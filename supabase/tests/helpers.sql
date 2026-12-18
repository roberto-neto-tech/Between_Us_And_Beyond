-- Auxiliares para os testes (carregados depois das migrações).
create schema if not exists tests;
grant usage on schema tests to public;

-- Volta ao superutilizador.
create or replace function tests.as_admin() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', false);
end $$;

-- Passa a agir como a conta `uid` (papel authenticated).
create or replace function tests.as_user(uid uuid) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, false);
  execute 'set role authenticated';
end $$;

-- Passa a agir como o serviço (service_role).
create or replace function tests.as_service() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, false);
  execute 'set role service_role';
end $$;

-- Passa só se o sql levantar uma exceção cuja mensagem satisfaça `like padrao`.
create or replace function tests.throws(sql text, padrao text) returns void language plpgsql as $$
declare msg text;
begin
  begin
    execute sql;
  exception when others then
    get stacked diagnostics msg = message_text;
    if msg like padrao then return; end if;
    raise exception 'Erro inesperado: "%" (esperado: "%")', msg, padrao;
  end;
  raise exception 'Esperava-se um erro "%", mas o sql correu sem falhar: %', padrao, sql;
end $$;

-- Cria uma conta (auth.users) e o respetivo perfil, mesmo que se esteja a agir como outro papel.
create or replace function tests.make_user(p_email text, p_name text, p_pronoun text default 'he')
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values (uid, p_email);
  insert into public.profiles (user_id, name, pronoun) values (uid, p_name, p_pronoun);
  return uid;
end $$;

-- Entra num espaço pelo caminho da app (`join_with_code`); se vier `{error}`, levanta-o como exceção.
create or replace function tests.join_space_code(p_code text) returns public.spaces language plpgsql as $$
declare j jsonb := public.join_with_code(p_code);
begin
  if j ? 'error' then raise exception '%', j ->> 'error'; end if;
  return jsonb_populate_record(null::public.spaces, j -> 'space');
end $$;

-- O shim tira o execute por omissão a PUBLIC; os auxiliares são chamados já como authenticated/service_role.
grant execute on all functions in schema tests to public;
-- Idem para os auxiliares que cada teste cria no esquema `tests` (só neste esquema, nunca em `public`).
alter default privileges in schema tests grant execute on functions to public;
