-- Revisão final: registo do aparelho para os avisos, segredo próprio do cron, limites do bucket,
-- limite de tentativas nos códigos de convite e limpeza diária sem corridas.

-- 1. Registar o aparelho para os avisos. O token é do aparelho, não da conta: se outra conta o tinha
--    (sessão que terminou sem passar por "Terminar sessão", app reinstalada), passa para quem entra
--    agora. Com o upsert direto a RLS recusava (a linha era de outra conta): a conta nova ficava sem
--    avisos e o aparelho continuava a receber os da conta antiga.
create function register_device(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'no_session'; end if;
  if p_token is null or p_token !~ '^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$' then
    raise exception 'invalid_token';
  end if;
  if p_platform is null or p_platform not in ('ios', 'android', 'web') then
    raise exception 'invalid_platform';
  end if;
  insert into devices (token, user_id, platform, updated_at)
  values (p_token, uid, p_platform, now())
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = excluded.updated_at;
end $$;
revoke execute on function register_device(text, text) from public, anon;
grant execute on function register_device(text, text) to authenticated;

-- A app deixa de escrever na tabela: regista pela função e só lê ou apaga as suas linhas.
revoke insert, update on devices from authenticated;

-- 2. Bucket das fotos: só JPEG até 5 MB (a app envia JPEG com 1600 px de largura no máximo, qualidade
--    0,8; a migração da app antiga também só envia JPEG).
update storage.buckets
set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg']
where id = 'photos';

-- 3. Códigos de convite: no máximo 20 tentativas falhadas por hora e por conta.
--    Uma função que levanta um erro desfaz tudo o que escreveu, por isso a contagem não pode ficar em
--    `join_space`. A app passa a chamar `join_with_code`, que devolve `{space}` ou `{error}` sem
--    levantar (a tentativa falhada fica gravada), e `join_space` deixa de poder ser chamada de fora.
create table code_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index code_attempts_user_idx on code_attempts (user_id, attempted_at);
revoke all on code_attempts from anon, authenticated;
alter table code_attempts enable row level security; -- sem políticas: só as funções lhe chegam

create function join_with_code(p_code text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  e spaces;
  n int;
  msg text;
begin
  if uid is null then return jsonb_build_object('error', 'no_profile'); end if;
  -- pedidos em paralelo da mesma conta ficam em fila, para a contagem não ser contornada
  perform pg_advisory_xact_lock(hashtextextended('code_attempts:' || uid::text, 0));
  select count(*) into n from code_attempts
    where user_id = uid and attempted_at > now() - interval '1 hour';
  if n >= 20 then return jsonb_build_object('error', 'too_many_attempts'); end if;

  begin
    e := join_space(p_code);
  exception when raise_exception then
    get stacked diagnostics msg = message_text;
    if msg in ('invalid_code', 'space_full') then
      insert into code_attempts (user_id) values (uid);
    end if;
    return jsonb_build_object('error', msg);
  end;
  return jsonb_build_object('space', to_jsonb(e));
end $$;
revoke execute on function join_with_code(text) from public, anon;
grant execute on function join_with_code(text) to authenticated;
revoke execute on function join_space(text) from authenticated;

-- 4. Limpeza diária:
--    - antes de apagar um espaço sem ninguém, tranca-o e volta a ver se continua sem ninguém
--      (`join_space` tranca a mesma linha: quem acabou de entrar não perde o espaço);
--    - apaga também as tentativas de código com mais de um dia.
create or replace function daily_cleanup() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare n_spaces int := 0; n_notifications int; c uuid;
begin
  for c in
    select e.id from spaces e
    where not exists (
      select 1 from members m where m.space_id = e.id and m.status in ('active', 'archived')
    )
  loop
    perform 1 from spaces where id = c for update;
    continue when not found;
    -- cada instrução vê o que entretanto foi confirmado: uma entrada que estava a meio já conta
    continue when exists (
      select 1 from members m where m.space_id = c and m.status in ('active', 'archived')
    );
    delete from spaces where id = c;
    n_spaces := n_spaces + 1;
  end loop;

  with deleted_rows as (
    delete from notifications where sent_at < now() - interval '30 days' returning 1
  )
  select count(*) into n_notifications from deleted_rows;

  delete from code_attempts where attempted_at < now() - interval '1 day';

  return jsonb_build_object('spaces', n_spaces, 'notifications', n_notifications);
end $$;
revoke execute on function daily_cleanup() from public, anon, authenticated;
grant execute on function daily_cleanup() to service_role;

-- 5. pg_cron: as duas tarefas passam a identificar-se com um segredo próprio (cabeçalho
--    `x-cron-secret`), em vez da chave JWT `service_role` antiga, que os projetos novos podem não
--    ter. No vault: `functions_url` (como antes) e `cron_secret`, igual à variável `CRON_SECRET` das
--    funções. O segredo `service_key` deixa de ser usado. `x-region` fixa a região das funções.
--    `cron.schedule` com o mesmo nome substitui a tarefa anterior. Sem pg_cron (testes locais) não faz nada.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule(
      'send-notifications',
      '* * * * *',
      $job$
        select net.http_post(
          url := (select decrypted_secret from vault.decrypted_secrets where name = 'functions_url') || '/send-notifications',
          headers := jsonb_build_object(
            'content-type', 'application/json',
            'x-region', 'eu-central-1',
            'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
          ),
          body := '{}'::jsonb
        )
      $job$
    );
    perform cron.schedule(
      'cleanup-photos',
      '17 3 * * *',
      $job$
        select net.http_post(
          url := (select decrypted_secret from vault.decrypted_secrets where name = 'functions_url') || '/cleanup-photos',
          headers := jsonb_build_object(
            'content-type', 'application/json',
            'x-region', 'eu-central-1',
            'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
          ),
          body := '{}'::jsonb
        )
      $job$
    );
  end if;
end $$;
