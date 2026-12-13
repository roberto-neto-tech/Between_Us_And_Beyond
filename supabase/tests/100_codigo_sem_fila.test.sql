-- Polimento: entrar_com_codigo não espera pelo cadeado da conta (pg_try_advisory_xact_lock).

-- o caminho normal continua igual: erro, entrada, contagem e permissões
do $$
declare r uuid := tests.utilizador('r100@t', 'R'); m uuid := tests.utilizador('m100@t', 'M', 'ela');
  e espacos; j jsonb; n int; def text;
begin
  perform tests.como(r); e := criar_espaco();
  perform tests.como(m);
  j := entrar_com_codigo('ZZZZZZ');
  assert j = jsonb_build_object('erro', 'codigo_invalido'), 'devia dizer codigo_invalido: ' || j::text;
  -- duas chamadas na mesma transação: o cadeado já é desta sessão, não se bloqueia a si própria
  j := entrar_com_codigo(e.codigo);
  assert j -> 'espaco' ->> 'id' = e.id::text, 'devia devolver o espaço: ' || j::text;
  assert meu_espaco() = e.id, 'M devia estar no espaço';

  perform tests.como_admin();
  select count(*) into n from tentativas_codigo where user_id = m; assert n = 1, 'devia haver 1 tentativa da M';
  assert not has_function_privilege('anon', 'entrar_com_codigo(text)', 'execute'), 'anon não devia poder chamar';
  assert has_function_privilege('authenticated', 'entrar_com_codigo(text)', 'execute'), 'authenticated devia poder chamar';
  assert not has_function_privilege('authenticated', 'entrar_espaco(text)', 'execute'), 'entrar_espaco voltou a abrir';
  select pg_get_functiondef(p.oid) into def from pg_proc p where p.proname = 'entrar_com_codigo';
  assert (select prosecdef from pg_proc where proname = 'entrar_com_codigo'), 'devia ser security definer';
  assert (select proconfig from pg_proc where proname = 'entrar_com_codigo') = array['search_path=public, pg_temp'], 'search_path mudou';
  assert def like '%pg_try_advisory_xact_lock%' and def not like '%perform pg_advisory_xact_lock%', 'ainda espera pelo cadeado';
end $$;

-- o limite de 20 tentativas falhadas por hora continua
do $$
declare r uuid := tests.utilizador('r101@t', 'R'); x uuid := tests.utilizador('x101@t', 'X');
  e espacos; j jsonb;
begin
  perform tests.como(r); e := criar_espaco();
  perform tests.como(x);
  for i in 1..20 loop
    j := entrar_com_codigo('ZZZZZZ');
    assert j ->> 'erro' = 'codigo_invalido', format('tentativa %s: %s', i, j);
  end loop;
  j := entrar_com_codigo(e.codigo);
  assert j = jsonb_build_object('erro', 'demasiadas_tentativas'), 'devia bloquear: ' || j::text;
  assert meu_espaco() is null, 'X entrou apesar do bloqueio';
  perform tests.como_admin();
end $$;

-- cadeado ocupado por outro pedido da mesma conta: responde logo demasiadas_tentativas, sem esperar.
-- Precisa de uma segunda sessão (dblink); onde a extensão não existir, este bloco não corre.
do $$
declare r uuid; x uuid; y uuid; e espacos; j jsonb; n int; t0 timestamptz;
  chave text; lig text;
begin
  if not exists (select 1 from pg_available_extensions where name = 'dblink') then
    raise notice 'dblink não está instalado: o teste do cadeado ocupado não correu';
    return;
  end if;
  create extension if not exists dblink;
  r := tests.utilizador('r102@t', 'R'); x := tests.utilizador('x102@t', 'X'); y := tests.utilizador('y102@t', 'Y');
  perform tests.como(r); e := criar_espaco();
  perform tests.como_admin();

  -- outra sessão segura o cadeado da conta X
  chave := format('select pg_advisory_lock(hashtextextended(%L, 0))', 'tentativas_codigo:' || x::text);
  lig := format('dbname=%s host=%s user=postgres', current_database(), split_part(current_setting('unix_socket_directories'), ',', 1));
  perform dblink_connect('outra', lig);
  perform * from dblink('outra', chave) as t(v text);

  perform tests.como(x);
  t0 := clock_timestamp();
  j := entrar_com_codigo(e.codigo);
  assert j = jsonb_build_object('erro', 'demasiadas_tentativas'), 'com o cadeado ocupado devia recusar: ' || j::text;
  assert clock_timestamp() - t0 < interval '2 seconds', 'ficou à espera do cadeado';
  assert meu_espaco() is null, 'X entrou com o cadeado ocupado';
  -- o cadeado é por conta: Y não é afetada
  perform tests.como(y);
  j := entrar_com_codigo('ZZZZZZ');
  assert j ->> 'erro' = 'codigo_invalido', 'Y não devia ser afetada: ' || j::text;

  perform tests.como_admin();
  -- o pedido recusado pelo cadeado não conta como tentativa falhada
  select count(*) into n from tentativas_codigo where user_id = x; assert n = 0, 'contou uma tentativa que não chegou a ser feita';
  perform dblink_disconnect('outra'); -- a sessão acaba e larga o cadeado

  perform tests.como(x);
  -- a sessão do outro lado pode demorar um instante a fechar
  for i in 1..50 loop
    j := entrar_com_codigo(e.codigo);
    exit when j ? 'espaco';
    perform pg_sleep(0.1);
  end loop;
  assert j -> 'espaco' ->> 'id' = e.id::text, 'com o cadeado livre devia entrar: ' || j::text;
  perform tests.como_admin();
end $$;
