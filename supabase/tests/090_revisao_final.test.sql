-- Revisão final: registo do aparelho, bucket das fotos, tentativas de código, limpeza e perfis em dois espaços.

-- registar_dispositivo: o token passa para quem entra agora no aparelho
do $$
declare a uuid := tests.utilizador('a90@t', 'A'); b uuid := tests.utilizador('b90@t', 'B', 'ela');
  n int; dono uuid; plat text;
begin
  perform tests.como(a);
  perform registar_dispositivo('ExponentPushToken[aparelho-1]', 'ios');
  perform registar_dispositivo('ExponentPushToken[so-da-a]', 'ios');
  -- registar outra vez o mesmo token não duplica
  perform registar_dispositivo('ExponentPushToken[aparelho-1]', 'ios');
  select count(*) into n from dispositivos; assert n = 2, 'A devia ter 2 aparelhos';

  -- B entra no mesmo aparelho sem A ter terminado a sessão
  perform tests.como(b);
  perform registar_dispositivo('ExponentPushToken[aparelho-1]', 'android');
  select count(*) into n from dispositivos; assert n = 1, 'B devia ver só o seu aparelho';

  perform tests.como_admin();
  select user_id, plataforma into dono, plat from dispositivos where token = 'ExponentPushToken[aparelho-1]';
  assert dono = b, 'o token devia ser de B';
  assert plat = 'android', 'a plataforma devia ser a do último registo';
  select count(*) into n from dispositivos where token = 'ExponentPushToken[aparelho-1]';
  assert n = 1, 'o token ficou em duas linhas';
  select count(*) into n from dispositivos where user_id = a and token = 'ExponentPushToken[aparelho-1]';
  assert n = 0, 'A ainda tem o token do aparelho';
  -- o outro aparelho de A não foi tocado
  select count(*) into n from dispositivos where user_id = a; assert n = 1, 'A perdeu o outro aparelho';

  perform tests.como(a);
  select count(*) into n from dispositivos; assert n = 1, 'A devia ver só o aparelho que ainda é seu';
  perform tests.como_admin();
end $$;

-- registar_dispositivo: só para a própria conta, com sessão, token Expo e plataforma conhecida
do $$
declare a uuid := tests.utilizador('a91@t', 'A'); b uuid := tests.utilizador('b91@t', 'B'); n int;
begin
  perform tests.como(a);
  perform registar_dispositivo('ExponentPushToken[da-a]', 'ios');
  -- a função não aceita outra conta (não há esse argumento) e a tabela não aceita escrita direta
  perform tests.erro(format('select registar_dispositivo(%L, %L, %L)', 'ExponentPushToken[x]', 'ios', b), '%does not exist%');
  perform tests.erro(format('insert into dispositivos (token, user_id, plataforma) values (%L, %L, %L)', 'ExponentPushToken[x]', b, 'ios'), '%permission denied%');
  perform tests.erro(format('insert into dispositivos (token, user_id, plataforma) values (%L, %L, %L)', 'ExponentPushToken[x]', a, 'ios'), '%permission denied%');
  perform tests.erro(format('update dispositivos set user_id = %L', b), '%permission denied%');
  perform tests.erro($q$select registar_dispositivo('lixo', 'ios')$q$, 'token_invalido');
  perform tests.erro($q$select registar_dispositivo(null, 'ios')$q$, 'token_invalido');
  perform tests.erro($q$select registar_dispositivo('ExponentPushToken[y]', 'windows')$q$, 'plataforma_invalida');

  -- B não vê nem apaga o aparelho de A
  perform tests.como(b);
  delete from dispositivos where token = 'ExponentPushToken[da-a]';
  perform tests.como_admin();
  select count(*) into n from dispositivos where user_id = a; assert n = 1, 'B apagou o aparelho de A';
  select count(*) into n from dispositivos where user_id = b; assert n = 0, 'B ficou com um aparelho que não registou';

  -- A apaga o seu ao terminar a sessão
  perform tests.como(a);
  delete from dispositivos where token = 'ExponentPushToken[da-a]';
  perform tests.como_admin();
  select count(*) into n from dispositivos where user_id = a; assert n = 0, 'A não conseguiu apagar o seu aparelho';

  -- sem sessão e sem conta
  execute 'set role anon';
  perform tests.erro($q$select registar_dispositivo('ExponentPushToken[z]', 'ios')$q$, '%permission denied%');
  perform tests.como_admin();
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, false);
  execute 'set role authenticated';
  perform tests.erro($q$select registar_dispositivo('ExponentPushToken[z]', 'ios')$q$, 'sem_sessao');
  perform tests.como_admin();
end $$;

-- bucket das fotos: só JPEG até 5 MB
do $$
declare lim bigint; tipos text[];
begin
  select file_size_limit, allowed_mime_types into lim, tipos from storage.buckets where id = 'fotos';
  assert lim = 5242880, 'limite de tamanho errado';
  assert tipos = array['image/jpeg'], 'tipos permitidos errados';
end $$;

-- entrar_com_codigo: devolve o espaço ou o erro, e entrar_espaco deixou de se chamar de fora
do $$
declare r uuid := tests.utilizador('r92@t', 'R'); m uuid := tests.utilizador('m92@t', 'M', 'ela');
  e espacos; j jsonb; n int;
begin
  perform tests.como(r); e := criar_espaco();
  perform tests.erro(format('select entrar_espaco(%L)', e.codigo), '%permission denied%');
  j := entrar_com_codigo(e.codigo);
  assert j = jsonb_build_object('erro', 'proprio_espaco'), 'devia dizer proprio_espaco: ' || j::text;

  perform tests.como(m);
  j := entrar_com_codigo('ZZZZZZ');
  assert j = jsonb_build_object('erro', 'codigo_invalido'), 'devia dizer codigo_invalido: ' || j::text;
  j := entrar_com_codigo(' ' || lower(e.codigo));
  assert j -> 'espaco' ->> 'id' = e.id::text, 'devia devolver o espaço: ' || j::text;
  assert j -> 'espaco' ->> 'codigo' = e.codigo and not (j ? 'erro');
  assert meu_espaco() = e.id, 'M devia estar no espaço';

  perform tests.como_admin();
  -- só o código errado contou como tentativa (o próprio código não conta)
  select count(*) into n from tentativas_codigo where user_id = m; assert n = 1, 'devia haver 1 tentativa da M';
  select count(*) into n from tentativas_codigo where user_id = r; assert n = 0, 'o próprio código não devia contar';

  execute 'set role anon';
  perform tests.erro($q$select entrar_com_codigo('ZZZZZZ')$q$, '%permission denied%');
  perform tests.como_admin();
end $$;

-- entrar_com_codigo: 20 tentativas falhadas por hora e por conta
do $$
declare r uuid := tests.utilizador('r93@t', 'R'); x uuid := tests.utilizador('x93@t', 'X');
  y uuid := tests.utilizador('y93@t', 'Y'); e espacos; j jsonb; n int;
begin
  perform tests.como(r); e := criar_espaco();
  perform tests.como(x);
  for i in 1..20 loop
    j := entrar_com_codigo('ZZZZZZ');
    assert j ->> 'erro' = 'codigo_invalido', format('tentativa %s: %s', i, j);
  end loop;
  -- à 21.ª já nem o código certo entra
  j := entrar_com_codigo(e.codigo);
  assert j = jsonb_build_object('erro', 'demasiadas_tentativas'), 'devia bloquear: ' || j::text;
  assert meu_espaco() is null, 'X entrou apesar do bloqueio';
  -- a tabela não se lê nem se limpa de fora
  perform tests.erro('select count(*) from tentativas_codigo', '%permission denied%');
  perform tests.erro('delete from tentativas_codigo', '%permission denied%');

  -- o limite é por conta: Y não é afetada
  perform tests.como(y);
  j := entrar_com_codigo('ZZZZZZ');
  assert j ->> 'erro' = 'codigo_invalido', 'Y não devia estar bloqueada';

  -- passada uma hora, X volta a poder entrar
  perform tests.como_admin();
  select count(*) into n from tentativas_codigo where user_id = x; assert n = 20, 'as tentativas bloqueadas não contam';
  update tentativas_codigo set em = now() - interval '61 minutes' where user_id = x;
  perform tests.como(x);
  j := entrar_com_codigo(e.codigo);
  assert j -> 'espaco' ->> 'id' = e.id::text, 'X devia entrar passada uma hora: ' || j::text;

  -- a limpeza diária apaga as tentativas com mais de um dia, e só essas
  perform tests.como_admin();
  update tentativas_codigo set em = now() - interval '25 hours' where user_id = x;
  perform tests.como_servico(); perform limpeza_diaria(); perform tests.como_admin();
  select count(*) into n from tentativas_codigo where user_id = x; assert n = 0, 'tentativas antigas por apagar';
  select count(*) into n from tentativas_codigo where user_id = y; assert n = 1, 'apagou tentativas recentes';
end $$;

-- limpeza_diaria: um espaço à espera do par (aberto, com quem o criou) não é apagado; sem ninguém, é
do $$
declare r uuid := tests.utilizador('r94@t', 'R'); m uuid := tests.utilizador('m94@t', 'M', 'ela');
  e espacos; j jsonb; n int;
begin
  perform tests.como(r); e := criar_espaco();
  perform tests.como_servico(); j := limpeza_diaria(); perform tests.como_admin();
  select count(*) into n from espacos where id = e.id; assert n = 1, 'apagou um espaço à espera do par';
  -- o par entra e a limpeza seguinte não lhes tira o espaço
  perform tests.como(m); perform tests.entrar(e.codigo);
  perform tests.como_servico(); j := limpeza_diaria(); perform tests.como_admin();
  assert (j ->> 'espacos')::int = 0, 'não devia apagar nenhum espaço: ' || j::text;
  select count(*) into n from membros where espaco_id = e.id and estado = 'ativo'; assert n = 2, 'perderam o espaço';
  -- conta apagada sem passar pela função (as linhas de membros vão em cascata): o espaço, aberto e sem ninguém, é apagado
  delete from auth.users where id in (r, m);
  perform tests.como_servico(); j := limpeza_diaria(); perform tests.como_admin();
  assert (j ->> 'espacos')::int = 1, 'devia apagar o espaço sem ninguém: ' || j::text;
  select count(*) into n from espacos where id = e.id; assert n = 0, 'o espaço sem ninguém ficou';
end $$;

-- perfis_ler com quem está em dois espaços: arquivado com quem saiu, ativo com o par de agora
do $$
declare r uuid := tests.utilizador('r95@t', 'R'); x uuid := tests.utilizador('x95@t', 'X', 'ela');
  m uuid := tests.utilizador('m95@t', 'M', 'ela'); e1 espacos; e2 espacos; n int; est text;
begin
  perform tests.como(r); e1 := criar_espaco();
  perform tests.como(x); perform tests.entrar(e1.codigo);
  -- X sai; R fica só no espaço fechado e cria outro (o primeiro passa a arquivado)
  perform tests.como_servico(); perform sair_do_espaco_bd(x, e1.id);
  perform tests.como(r); e2 := criar_espaco();
  assert e2.id <> e1.id, 'devia criar um espaço novo';
  perform tests.como(m); perform tests.entrar(e2.codigo);
  perform tests.como_admin();
  select estado into est from membros where espaco_id = e1.id and user_id = r; assert est = 'arquivado';
  select estado into est from membros where espaco_id = e1.id and user_id = x; assert est = 'saiu';

  -- R lê o seu perfil e o da M (par de agora), não o de X (saiu do espaço arquivado)
  perform tests.como(r);
  select count(*) into n from perfis; assert n = 2, format('R devia ler 2 perfis, leu %s', n);
  select count(*) into n from perfis where user_id = m; assert n = 1, 'R devia ler o perfil da M';
  select count(*) into n from perfis where user_id = x; assert n = 0, 'R ainda lê o perfil de quem saiu';
  -- R continua a ver os dois espaços
  select count(*) into n from espacos; assert n = 2, 'R devia ver o espaço arquivado e o ativo';

  -- M só lê o seu e o de R; não chega a X pelo espaço antigo de R
  perform tests.como(m);
  select count(*) into n from perfis; assert n = 2, format('M devia ler 2 perfis, leu %s', n);
  select count(*) into n from perfis where user_id = x; assert n = 0, 'M lê o perfil do ex-par de R';
  select count(*) into n from espacos; assert n = 1, 'M vê o espaço antigo de R';

  -- X só lê o seu
  perform tests.como(x);
  select count(*) into n from perfis; assert n = 1, format('X devia ler só o seu perfil, leu %s', n);
  perform tests.como_admin();

  -- com os dois arquivados no espaço antigo (X não saiu, só mudou de espaço), R lê os dois
  update membros set estado = 'arquivado' where espaco_id = e1.id and user_id = x;
  perform tests.como(r);
  select count(*) into n from perfis; assert n = 3, format('R devia ler 3 perfis, leu %s', n);
  perform tests.como(m);
  select count(*) into n from perfis where user_id = x; assert n = 0, 'M lê o perfil de X sem espaço em comum';
  perform tests.como_admin();
end $$;
