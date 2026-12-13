-- Revisão final: registo do aparelho para os avisos, segredo próprio do cron, limites do bucket,
-- limite de tentativas nos códigos de convite e limpeza diária sem corridas.

-- 1. Registar o aparelho para os avisos. O token é do aparelho, não da conta: se outra conta o tinha
--    (sessão que terminou sem passar por "Terminar sessão", app reinstalada), passa para quem entra
--    agora. Com o upsert direto a RLS recusava (a linha era de outra conta): a conta nova ficava sem
--    avisos e o aparelho continuava a receber os da conta antiga.
create function registar_dispositivo(p_token text, p_plataforma text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sem_sessao'; end if;
  if p_token is null or p_token !~ '^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$' then
    raise exception 'token_invalido';
  end if;
  if p_plataforma is null or p_plataforma not in ('ios', 'android', 'web') then
    raise exception 'plataforma_invalida';
  end if;
  insert into dispositivos (token, user_id, plataforma, atualizado_em)
  values (p_token, uid, p_plataforma, now())
  on conflict (token) do update
    set user_id = excluded.user_id, plataforma = excluded.plataforma, atualizado_em = excluded.atualizado_em;
end $$;
revoke execute on function registar_dispositivo(text, text) from public, anon;
grant execute on function registar_dispositivo(text, text) to authenticated;

-- A app deixa de escrever na tabela: regista pela função e só lê ou apaga as suas linhas.
revoke insert, update on dispositivos from authenticated;

-- 2. Bucket das fotos: só JPEG até 5 MB (a app envia JPEG com 1600 px de largura no máximo, qualidade
--    0,8; a migração da app antiga também só envia JPEG).
update storage.buckets
set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg']
where id = 'fotos';

-- 3. Códigos de convite: no máximo 20 tentativas falhadas por hora e por conta.
--    Uma função que levanta um erro desfaz tudo o que escreveu, por isso a contagem não pode ficar em
--    `entrar_espaco`. A app passa a chamar `entrar_com_codigo`, que devolve `{espaco}` ou `{erro}` sem
--    levantar (a tentativa falhada fica gravada), e `entrar_espaco` deixa de poder ser chamada de fora.
create table tentativas_codigo (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  em timestamptz not null default now()
);
create index tentativas_codigo_user_idx on tentativas_codigo (user_id, em);
revoke all on tentativas_codigo from anon, authenticated;
alter table tentativas_codigo enable row level security; -- sem políticas: só as funções lhe chegam

create function entrar_com_codigo(p_codigo text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  e espacos;
  n int;
  msg text;
begin
  if uid is null then return jsonb_build_object('erro', 'sem_perfil'); end if;
  -- pedidos em paralelo da mesma conta ficam em fila, para a contagem não ser contornada
  perform pg_advisory_xact_lock(hashtextextended('tentativas_codigo:' || uid::text, 0));
  select count(*) into n from tentativas_codigo
    where user_id = uid and em > now() - interval '1 hour';
  if n >= 20 then return jsonb_build_object('erro', 'demasiadas_tentativas'); end if;

  begin
    e := entrar_espaco(p_codigo);
  exception when raise_exception then
    get stacked diagnostics msg = message_text;
    if msg in ('codigo_invalido', 'espaco_cheio') then
      insert into tentativas_codigo (user_id) values (uid);
    end if;
    return jsonb_build_object('erro', msg);
  end;
  return jsonb_build_object('espaco', to_jsonb(e));
end $$;
revoke execute on function entrar_com_codigo(text) from public, anon;
grant execute on function entrar_com_codigo(text) to authenticated;
revoke execute on function entrar_espaco(text) from authenticated;

-- 4. Limpeza diária:
--    - antes de apagar um espaço sem ninguém, tranca-o e volta a ver se continua sem ninguém
--      (`entrar_espaco` tranca a mesma linha: quem acabou de entrar não perde o espaço);
--    - apaga também as tentativas de código com mais de um dia.
create or replace function limpeza_diaria() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare n_espacos int := 0; n_avisos int; c uuid;
begin
  for c in
    select e.id from espacos e
    where not exists (
      select 1 from membros m where m.espaco_id = e.id and m.estado in ('ativo', 'arquivado')
    )
  loop
    perform 1 from espacos where id = c for update;
    continue when not found;
    -- cada instrução vê o que entretanto foi confirmado: uma entrada que estava a meio já conta
    continue when exists (
      select 1 from membros m where m.espaco_id = c and m.estado in ('ativo', 'arquivado')
    );
    delete from espacos where id = c;
    n_espacos := n_espacos + 1;
  end loop;

  with apagados as (
    delete from avisos where enviado_em < now() - interval '30 days' returning 1
  )
  select count(*) into n_avisos from apagados;

  delete from tentativas_codigo where em < now() - interval '1 day';

  return jsonb_build_object('espacos', n_espacos, 'avisos', n_avisos);
end $$;
revoke execute on function limpeza_diaria() from public, anon, authenticated;
grant execute on function limpeza_diaria() to service_role;

-- 5. pg_cron: as duas tarefas passam a identificar-se com um segredo próprio (cabeçalho
--    `x-cron-segredo`), em vez da chave JWT `service_role` antiga, que os projetos novos podem não
--    ter. No vault: `url_funcoes` (como antes) e `segredo_cron`, igual à variável `CRON_SEGREDO` das
--    funções. O segredo `chave_servico` deixa de ser usado. `x-region` fixa a região das funções.
--    `cron.schedule` com o mesmo nome substitui a tarefa anterior. Sem pg_cron (testes locais) não faz nada.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule(
      'enviar-avisos',
      '* * * * *',
      $job$
        select net.http_post(
          url := (select decrypted_secret from vault.decrypted_secrets where name = 'url_funcoes') || '/enviar-avisos',
          headers := jsonb_build_object(
            'content-type', 'application/json',
            'x-region', 'eu-central-1',
            'x-cron-segredo', (select decrypted_secret from vault.decrypted_secrets where name = 'segredo_cron')
          ),
          body := '{}'::jsonb
        )
      $job$
    );
    perform cron.schedule(
      'limpar-fotos',
      '17 3 * * *',
      $job$
        select net.http_post(
          url := (select decrypted_secret from vault.decrypted_secrets where name = 'url_funcoes') || '/limpar-fotos',
          headers := jsonb_build_object(
            'content-type', 'application/json',
            'x-region', 'eu-central-1',
            'x-cron-segredo', (select decrypted_secret from vault.decrypted_secrets where name = 'segredo_cron')
          ),
          body := '{}'::jsonb
        )
      $job$
    );
  end if;
end $$;
