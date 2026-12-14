-- Polimento: join_with_code não espera pelo cadeado da conta (pg_try_advisory_xact_lock).

-- o caminho normal continua igual: erro, entrada, contagem e permissões
do $$
declare r uuid := tests.make_user('r100@t', 'R'); m uuid := tests.make_user('m100@t', 'M', 'she');
  e spaces; j jsonb; n int; def text;
begin
  perform tests.as_user(r); e := create_space();
  perform tests.as_user(m);
  j := join_with_code('ZZZZZZ');
  assert j = jsonb_build_object('error', 'invalid_code'), 'devia dizer invalid_code: ' || j::text;
  -- duas chamadas na mesma transação: o cadeado já é desta sessão, não se bloqueia a si própria
  j := join_with_code(e.code);
  assert j -> 'space' ->> 'id' = e.id::text, 'devia devolver o espaço: ' || j::text;
  assert my_space() = e.id, 'M devia estar no espaço';

  perform tests.as_admin();
  select count(*) into n from code_attempts where user_id = m; assert n = 1, 'devia haver 1 tentativa da M';
  assert not has_function_privilege('anon', 'join_with_code(text)', 'execute'), 'anon não devia poder chamar';
  assert has_function_privilege('authenticated', 'join_with_code(text)', 'execute'), 'authenticated devia poder chamar';
  assert not has_function_privilege('authenticated', 'join_space(text)', 'execute'), 'join_space voltou a abrir';
  select pg_get_functiondef(p.oid) into def from pg_proc p where p.proname = 'join_with_code';
  assert (select prosecdef from pg_proc where proname = 'join_with_code'), 'devia ser security definer';
  assert (select proconfig from pg_proc where proname = 'join_with_code') = array['search_path=public, pg_temp'], 'search_path mudou';
  assert def like '%pg_try_advisory_xact_lock%' and def not like '%perform pg_advisory_xact_lock%', 'ainda espera pelo cadeado';
end $$;

-- o limite de 20 tentativas falhadas por hora continua
do $$
declare r uuid := tests.make_user('r101@t', 'R'); x uuid := tests.make_user('x101@t', 'X');
  e spaces; j jsonb;
begin
  perform tests.as_user(r); e := create_space();
  perform tests.as_user(x);
  for i in 1..20 loop
    j := join_with_code('ZZZZZZ');
    assert j ->> 'error' = 'invalid_code', format('tentativa %s: %s', i, j);
  end loop;
  j := join_with_code(e.code);
  assert j = jsonb_build_object('error', 'too_many_attempts'), 'devia bloquear: ' || j::text;
  assert my_space() is null, 'X entrou apesar do bloqueio';
  perform tests.as_admin();
end $$;

-- cadeado ocupado por outro pedido da mesma conta: responde logo too_many_attempts, sem esperar.
-- Precisa de uma segunda sessão (dblink); onde a extensão não existir, este bloco não corre.
do $$
declare r uuid; x uuid; y uuid; e spaces; j jsonb; n int; t0 timestamptz;
  chave text; lig text;
begin
  if not exists (select 1 from pg_available_extensions where name = 'dblink') then
    raise notice 'dblink não está instalado: o teste do cadeado ocupado não correu';
    return;
  end if;
  create extension if not exists dblink;
  r := tests.make_user('r102@t', 'R'); x := tests.make_user('x102@t', 'X'); y := tests.make_user('y102@t', 'Y');
  perform tests.as_user(r); e := create_space();
  perform tests.as_admin();

  -- outra sessão segura o cadeado da conta X
  chave := format('select pg_advisory_lock(hashtextextended(%L, 0))', 'code_attempts:' || x::text);
  lig := format('dbname=%s host=%s user=postgres', current_database(), split_part(current_setting('unix_socket_directories'), ',', 1));
  perform dblink_connect('outra', lig);
  perform * from dblink('outra', chave) as t(v text);

  perform tests.as_user(x);
  t0 := clock_timestamp();
  j := join_with_code(e.code);
  assert j = jsonb_build_object('error', 'too_many_attempts'), 'com o cadeado ocupado devia recusar: ' || j::text;
  assert clock_timestamp() - t0 < interval '2 seconds', 'ficou à espera do cadeado';
  assert my_space() is null, 'X entrou com o cadeado ocupado';
  -- o cadeado é por conta: Y não é afetada
  perform tests.as_user(y);
  j := join_with_code('ZZZZZZ');
  assert j ->> 'error' = 'invalid_code', 'Y não devia ser afetada: ' || j::text;

  perform tests.as_admin();
  -- o pedido recusado pelo cadeado não conta como tentativa falhada
  select count(*) into n from code_attempts where user_id = x; assert n = 0, 'contou uma tentativa que não chegou a ser feita';
  perform dblink_disconnect('outra'); -- a sessão acaba e larga o cadeado

  perform tests.as_user(x);
  -- a sessão do outro lado pode demorar um instante a fechar
  for i in 1..50 loop
    j := join_with_code(e.code);
    exit when j ? 'space';
    perform pg_sleep(0.1);
  end loop;
  assert j -> 'space' ->> 'id' = e.id::text, 'com o cadeado livre devia entrar: ' || j::text;
  perform tests.as_admin();
end $$;
