-- Afinação: corrige os avisos do Supabase (advisors) sem mudar nada para quem usa a app e sem
-- alargar nenhuma permissão.
--
--   1. As funções auxiliares das regras (RLS) saem de `public` para um esquema `private`, que a API
--      (PostgREST) não expõe: deixam de poder ser chamadas em /rest/v1/rpc/*.
--   2. `pg_net` passa do esquema `public` para `extensions`.
--   3. Seis políticas passam a usar `(select auth.uid())`, que o Postgres avalia uma vez por
--      consulta em vez de uma vez por linha.
--   4. Índices nas chaves estrangeiras que não tinham nenhum.

-- 1. Esquema `private` -------------------------------------------------------------------------
--
-- `is_member`, `partner_of` e `photo_readable` são `security definer` e `authenticated` tem de as
-- poder executar, porque as políticas (RLS) correm com o papel de quem faz o pedido. Enquanto
-- estavam em `public`, isso também as deixava abertas em /rest/v1/rpc/. A app e as funções Edge
-- nunca as chamam por `.rpc(` (verificado em `mobile/` e `supabase/functions`).
--
-- Solução: mudam de esquema. `private` não está nos esquemas expostos pela API, por isso continuam
-- a servir as políticas e deixam de ser chamáveis de fora. `alter function ... set schema` mantém
-- o OID, o dono e as permissões: as políticas, que guardam a função pelo OID, continuam a funcionar
-- sem serem recriadas (e passam a mostrar `private.is_member(...)` na sua definição).
--
-- `space_folder` vai também. Não é `security definer` nem lê dados (só converte a primeira pasta
-- de um caminho em uuid), por isso o aviso não a apanha e deixá-la em `public` não era um risco.
-- Mas é uma peça interna das regras das fotos, que a app nunca chama, e o custo de a mudar é
-- pequeno: `photo_readable` tem de ser recriada de qualquer maneira e só `orphan_photos` se junta à
-- lista. Assim, em `public` ficam apenas as funções que são mesmo a API da app e do servidor.
--
-- `my_space` fica em `public` de propósito: não está na lista de avisos a tratar aqui.
--
-- `anon` não recebe `usage`. `authenticated` precisa dele para as políticas. `service_role` não:
-- ignora a RLS (as políticas nem são avaliadas) e as funções que chama (`orphan_photos`) são
-- `security definer`, ou seja, chegam a `private` com as permissões do dono.
--
-- Uma função nova em `private` tem de trazer o seu `revoke ... from public` na própria migração.
create schema private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter function is_member(uuid) set schema private;
alter function partner_of(uuid, uuid) set schema private;
alter function photo_readable(text) set schema private;
alter function space_folder(text) set schema private;

-- As permissões vêm com as funções; ficam aqui escritas outra vez, iguais às das migrações
-- anteriores: execute só para `authenticated`, nada para `anon` nem para PUBLIC.
revoke execute on function private.is_member(uuid), private.partner_of(uuid, uuid),
  private.photo_readable(text), private.space_folder(text) from public, anon;
grant execute on function private.is_member(uuid), private.partner_of(uuid, uuid),
  private.photo_readable(text), private.space_folder(text) to authenticated;

-- As funções que chamavam estas pelo nome (com `search_path = public`) deixavam de as encontrar.
-- São recriadas com o esquema escrito (`private.`); o corpo, o `security definer` e o `search_path`
-- ficam exatamente como estavam, e as permissões são repetidas tal e qual. São cinco:
--   photo_readable (is_member, space_folder), write_diary (partner_of), diary_days (is_member),
--   diary_stats (is_member) e orphan_photos (space_folder).

-- (da migração 0700)
create or replace function private.photo_readable(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select array_length(storage.foldername(p_name), 1) = 2
    and private.space_folder(p_name) is not null
    and (
      (storage.foldername(p_name))[2] = auth.uid()::text
      or (
        private.is_member(private.space_folder(p_name))
        and exists (
          select 1 from members m
          where m.space_id = private.space_folder(p_name)
            and m.user_id::text = (storage.foldername(p_name))[2]
            and m.status in ('active', 'archived')
        )
      )
    )
$$;
revoke execute on function private.photo_readable(text) from public, anon;
grant execute on function private.photo_readable(text) to authenticated;

-- (da migração 0200)
create or replace function write_diary(p_day date, p_text text) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  e spaces;
  p profiles;
  today date;
  t text := btrim(p_text);
  partner uuid;
  is_first boolean;
  partner_already_wrote boolean;
begin
  if uid is null then raise exception 'no_space'; end if;
  select * into e from spaces where id = my_space();
  if not found then raise exception 'no_space'; end if;
  if e.closed then raise exception 'space_closed'; end if;

  select * into p from profiles where user_id = uid;
  today := (now() at time zone coalesce(p.timezone, 'Europe/Lisbon'))::date;
  if p_day is null or p_day < today - 7 or p_day > today then raise exception 'day_out_of_range'; end if;

  if t is null or t = '' then raise exception 'empty_text'; end if;
  if char_length(t) > 2000 then raise exception 'text_too_long'; end if;

  -- serializa as escritas do mesmo dia no espaço, para o "revelado" não se perder entre os dois
  perform pg_advisory_xact_lock(hashtextextended(e.id::text || '/' || p_day::text, 0));

  insert into diary_entries (space_id, author_id, day, body)
  values (e.id, uid, p_day, t)
  on conflict (space_id, author_id, day) do update
    set body = excluded.body, deleted = false, updated_at = now()
  returning (xmax = 0) into is_first;

  if not is_first then return; end if;

  partner := private.partner_of(e.id, uid);
  if partner is null or not exists (
    select 1 from members where space_id = e.id and user_id = partner and status = 'active'
  ) then
    return;
  end if;

  select exists (
    select 1 from diary_entries
    where space_id = e.id and author_id = partner and day = p_day and not deleted
  ) into partner_already_wrote;

  -- nunca levar o texto no aviso
  insert into notifications (recipient_id, kind, data)
  values (
    partner,
    case when partner_already_wrote then 'revealed' else 'partner_wrote' end,
    jsonb_build_object('author_name', p.name, 'author_pronoun', p.pronoun, 'day', p_day)
  );
end $$;

create or replace function diary_days(
  p_space uuid default null,
  p_before date default null,
  p_limit int default 40,
  p_search text default null
) returns table (day date, my_text text, partner_wrote boolean, partner_text text, partner_deleted boolean)
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_space uuid := coalesce(p_space, my_space());
  term text := nullif(btrim(p_search), '');
begin
  if uid is null or v_space is null or not private.is_member(v_space) then raise exception 'no_space'; end if;

  return query
  with by_day as (
    select
      d.day,
      max(d.body) filter (where d.author_id = uid and not d.deleted) as mine,
      max(d.body) filter (where d.author_id is distinct from uid and not d.deleted) as theirs,
      bool_or(d.author_id is distinct from uid and not d.deleted) as theirs_exists,
      bool_or(d.author_id is distinct from uid and not d.deleted and d.always_visible) as theirs_always,
      bool_or(d.author_id is distinct from uid and d.deleted) as theirs_deleted
    from diary_entries d
    where d.space_id = v_space and d.day < coalesce(p_before, 'infinity'::date)
    group by d.day
  ),
  visible as (
    select
      pd.day,
      pd.mine,
      coalesce(pd.theirs_exists, false) as wrote,
      case when pd.theirs_exists and (pd.mine is not null or pd.theirs_always) then pd.theirs end as theirs_visible,
      coalesce(pd.theirs_deleted, false) and not coalesce(pd.theirs_exists, false) as deleted
    from by_day pd
    where pd.mine is not null or pd.theirs_exists
  )
  select v.day, v.mine, v.wrote, v.theirs_visible, v.deleted
  from visible v
  where term is null
     or v.mine ilike '%' || term || '%'
     or v.theirs_visible ilike '%' || term || '%'
  order by v.day desc
  limit greatest(least(coalesce(p_limit, 40), 100), 0);
end $$;

create or replace function diary_stats(p_space uuid default null) returns table (days_together int)
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); v_space uuid := coalesce(p_space, my_space());
begin
  if uid is null or v_space is null or not private.is_member(v_space) then raise exception 'no_space'; end if;
  return query
  select count(*)::int from (
    select d.day from diary_entries d
    where d.space_id = v_space and not d.deleted
    group by d.day
    having bool_or(d.author_id = uid) and bool_or(d.author_id is distinct from uid)
  ) j;
end $$;

revoke execute on function write_diary(date, text), diary_days(uuid, date, int, text),
  diary_stats(uuid) from public, anon;
grant execute on function write_diary(date, text), diary_days(uuid, date, int, text),
  diary_stats(uuid) to authenticated;

-- (da migração 0700)
create or replace function orphan_photos(p_limit int default 1000) returns setof text
language sql stable security definer set search_path = public as $$
  select o.name from storage.objects o
  where o.bucket_id = 'photos'
    and array_length(storage.foldername(o.name), 1) = 2
    and private.space_folder(o.name) is not null
    and not exists (
      select 1 from members m
      where m.space_id = private.space_folder(o.name)
        and m.user_id::text = (storage.foldername(o.name))[2]
        and m.status in ('active', 'archived')
    )
  order by o.name
  limit greatest(p_limit, 0)
$$;
revoke execute on function orphan_photos(int) from public, anon, authenticated;
grant execute on function orphan_photos(int) to service_role;

-- 2. pg_net em `extensions` ------------------------------------------------------------------------
--
-- `pg_net` não aceita `alter extension ... set schema`, por isso apaga-se e volta a criar-se. As
-- funções continuam no esquema `net` (é a própria extensão que o cria), por isso as tarefas do
-- pg_cron, que chamam `net.http_post`, continuam a funcionar sem serem tocadas.
--
-- Ao apagar a extensão perdem-se os pedidos que estivessem na fila (`net.http_request_queue`) e as
-- respostas guardadas (`net._http_response`). Aqui não faz mal: os pedidos são só as chamadas das
-- duas tarefas agendadas, que se repetem sozinhas (`send-notifications` a cada minuto,
-- `cleanup-photos` todos os dias), e ninguém lê as respostas.
--
-- Sem pg_net (testes locais) não faz nada; se já estiver em `extensions`, também não.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_net')
     or exists (select 1 from pg_available_extensions where name = 'pg_net') then
    if exists (
      select 1 from pg_extension x join pg_namespace n on n.oid = x.extnamespace
      where x.extname = 'pg_net' and n.nspname <> 'extensions'
    ) then
      drop extension pg_net;
    end if;
    create schema if not exists extensions;
    create extension if not exists pg_net with schema extensions;
  end if;
end $$;

-- 3. Políticas com `(select auth.uid())` -----------------------------------------------------------
--
-- Com `auth.uid()` solto, o Postgres chama a função para cada linha; dentro de um `select` avalia-a
-- uma vez por consulta. O resultado é o mesmo. Cada política é apagada e recriada com a definição
-- em vigor (comando, papéis, `using` e `with check` iguais); só muda essa chamada.

-- profiles_read: definição da migração 0800.
drop policy profiles_read on profiles;
create policy profiles_read on profiles for select to authenticated using (
  user_id = (select auth.uid())
  or exists (
    select 1 from members m
    where m.user_id = profiles.user_id
      and m.status in ('active', 'archived')
      and private.is_member(m.space_id)
  )
);

drop policy profiles_update on profiles;
create policy profiles_update on profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy devices_own on devices;
create policy devices_own on devices for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy moments_create on moments;
create policy moments_create on moments for insert to authenticated
  with check (author_id = (select auth.uid()) and space_id = my_space());

drop policy moments_update on moments;
create policy moments_update on moments for update to authenticated
  using (author_id = (select auth.uid()) and space_id = my_space())
  with check (author_id = (select auth.uid()) and space_id = my_space());

drop policy moments_delete on moments;
create policy moments_delete on moments for delete to authenticated
  using (author_id = (select auth.uid()) and space_id = my_space());

-- 4. Índices nas chaves estrangeiras ---------------------------------------------------------------
--
-- Nenhum índice existente começava por estas colunas (diary_entries: (space_id, author_id, day) e
-- (space_id, day); moments: (space_id, day) e (space_id, legacy_id); notifications: (created_at)
-- parcial e (subject_id) parcial). Servem sobretudo o apagar de uma conta (as cascatas a partir de
-- auth.users procuram por estas colunas).
create index diary_entries_author_idx on diary_entries (author_id);
create index moments_author_idx on moments (author_id);
create index notifications_recipient_idx on notifications (recipient_id);
