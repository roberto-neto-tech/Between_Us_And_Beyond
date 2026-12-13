-- Auxiliares para os testes (carregados depois das migrações).
create schema if not exists tests;
grant usage on schema tests to public;

-- Volta ao superutilizador.
create or replace function tests.como_admin() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', false);
end $$;

-- Passa a agir como a conta `uid` (papel authenticated).
create or replace function tests.como(uid uuid) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, false);
  execute 'set role authenticated';
end $$;

-- Passa a agir como o serviço (service_role).
create or replace function tests.como_servico() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, false);
  execute 'set role service_role';
end $$;

-- Passa só se o sql levantar uma exceção cuja mensagem satisfaça `like padrao`.
create or replace function tests.erro(sql text, padrao text) returns void language plpgsql as $$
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
create or replace function tests.utilizador(p_email text, p_nome text, p_tratamento text default 'ele')
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values (uid, p_email);
  insert into public.perfis (user_id, nome, tratamento) values (uid, p_nome, p_tratamento);
  return uid;
end $$;

-- Entra num espaço pelo caminho da app (`entrar_com_codigo`); se vier `{erro}`, levanta-o como exceção.
create or replace function tests.entrar(p_codigo text) returns public.espacos language plpgsql as $$
declare j jsonb := public.entrar_com_codigo(p_codigo);
begin
  if j ? 'erro' then raise exception '%', j ->> 'erro'; end if;
  return jsonb_populate_record(null::public.espacos, j -> 'espaco');
end $$;
