-- Revisão final: registo do aparelho, bucket das fotos, tentativas de código, limpeza e perfis em dois espaços.

-- register_device: o token passa para quem entra agora no aparelho
do $$
declare a uuid := tests.make_user('a90@t', 'A'); b uuid := tests.make_user('b90@t', 'B', 'she');
  n int; dono uuid; plat text;
begin
  perform tests.as_user(a);
  perform register_device('ExponentPushToken[aparelho-1]', 'ios');
  perform register_device('ExponentPushToken[so-da-a]', 'ios');
  -- registar outra vez o mesmo token não duplica
  perform register_device('ExponentPushToken[aparelho-1]', 'ios');
  select count(*) into n from devices; assert n = 2, 'A devia ter 2 aparelhos';

  -- B entra no mesmo aparelho sem A ter terminado a sessão
  perform tests.as_user(b);
  perform register_device('ExponentPushToken[aparelho-1]', 'android');
  select count(*) into n from devices; assert n = 1, 'B devia ver só o seu aparelho';

  perform tests.as_admin();
  select user_id, platform into dono, plat from devices where token = 'ExponentPushToken[aparelho-1]';
  assert dono = b, 'o token devia ser de B';
  assert plat = 'android', 'a plataforma devia ser a do último registo';
  select count(*) into n from devices where token = 'ExponentPushToken[aparelho-1]';
  assert n = 1, 'o token ficou em duas linhas';
  select count(*) into n from devices where user_id = a and token = 'ExponentPushToken[aparelho-1]';
  assert n = 0, 'A ainda tem o token do aparelho';
  -- o outro aparelho de A não foi tocado
  select count(*) into n from devices where user_id = a; assert n = 1, 'A perdeu o outro aparelho';

  perform tests.as_user(a);
  select count(*) into n from devices; assert n = 1, 'A devia ver só o aparelho que ainda é seu';
  perform tests.as_admin();
end $$;

-- register_device: só para a própria conta, com sessão, token Expo e plataforma conhecida
do $$
declare a uuid := tests.make_user('a91@t', 'A'); b uuid := tests.make_user('b91@t', 'B'); n int;
begin
  perform tests.as_user(a);
  perform register_device('ExponentPushToken[da-a]', 'ios');
  -- a função não aceita outra conta (não há esse argumento) e a tabela não aceita escrita direta
  perform tests.throws(format('select register_device(%L, %L, %L)', 'ExponentPushToken[x]', 'ios', b), '%does not exist%');
  perform tests.throws(format('insert into devices (token, user_id, platform) values (%L, %L, %L)', 'ExponentPushToken[x]', b, 'ios'), '%permission denied%');
  perform tests.throws(format('insert into devices (token, user_id, platform) values (%L, %L, %L)', 'ExponentPushToken[x]', a, 'ios'), '%permission denied%');
  perform tests.throws(format('update devices set user_id = %L', b), '%permission denied%');
  perform tests.throws($q$select register_device('lixo', 'ios')$q$, 'invalid_token');
  perform tests.throws($q$select register_device(null, 'ios')$q$, 'invalid_token');
  perform tests.throws($q$select register_device('ExponentPushToken[y]', 'windows')$q$, 'invalid_platform');

  -- B não vê nem apaga o aparelho de A
  perform tests.as_user(b);
  delete from devices where token = 'ExponentPushToken[da-a]';
  perform tests.as_admin();
  select count(*) into n from devices where user_id = a; assert n = 1, 'B apagou o aparelho de A';
  select count(*) into n from devices where user_id = b; assert n = 0, 'B ficou com um aparelho que não registou';

  -- A apaga o seu ao terminar a sessão
  perform tests.as_user(a);
  delete from devices where token = 'ExponentPushToken[da-a]';
  perform tests.as_admin();
  select count(*) into n from devices where user_id = a; assert n = 0, 'A não conseguiu apagar o seu aparelho';

  -- sem sessão e sem conta
  execute 'set role anon';
  perform tests.throws($q$select register_device('ExponentPushToken[z]', 'ios')$q$, '%permission denied%');
  perform tests.as_admin();
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, false);
  execute 'set role authenticated';
  perform tests.throws($q$select register_device('ExponentPushToken[z]', 'ios')$q$, 'no_session');
  perform tests.as_admin();
end $$;

-- bucket das fotos: só JPEG até 5 MB
do $$
declare lim bigint; tipos text[];
begin
  select file_size_limit, allowed_mime_types into lim, tipos from storage.buckets where id = 'photos';
  assert lim = 5242880, 'limite de tamanho errado';
  assert tipos = array['image/jpeg'], 'tipos permitidos errados';
end $$;

-- join_with_code: devolve o espaço ou o erro, e join_space deixou de se chamar de fora
do $$
declare r uuid := tests.make_user('r92@t', 'R'); m uuid := tests.make_user('m92@t', 'M', 'she');
  e spaces; j jsonb; n int;
begin
  perform tests.as_user(r); e := create_space();
  perform tests.throws(format('select join_space(%L)', e.code), '%permission denied%');
  j := join_with_code(e.code);
  assert j = jsonb_build_object('error', 'own_space'), 'devia dizer own_space: ' || j::text;

  perform tests.as_user(m);
  j := join_with_code('ZZZZZZ');
  assert j = jsonb_build_object('error', 'invalid_code'), 'devia dizer invalid_code: ' || j::text;
  j := join_with_code(' ' || lower(e.code));
  assert j -> 'space' ->> 'id' = e.id::text, 'devia devolver o espaço: ' || j::text;
  assert j -> 'space' ->> 'code' = e.code and not (j ? 'error');
  assert my_space() = e.id, 'M devia estar no espaço';

  perform tests.as_admin();
  -- só o código errado contou como tentativa (o próprio código não conta)
  select count(*) into n from code_attempts where user_id = m; assert n = 1, 'devia haver 1 tentativa da M';
  select count(*) into n from code_attempts where user_id = r; assert n = 0, 'o próprio código não devia contar';

  execute 'set role anon';
  perform tests.throws($q$select join_with_code('ZZZZZZ')$q$, '%permission denied%');
  perform tests.as_admin();
end $$;

-- join_with_code: 20 tentativas falhadas por hora e por conta
do $$
declare r uuid := tests.make_user('r93@t', 'R'); x uuid := tests.make_user('x93@t', 'X');
  y uuid := tests.make_user('y93@t', 'Y'); e spaces; j jsonb; n int;
begin
  perform tests.as_user(r); e := create_space();
  perform tests.as_user(x);
  for i in 1..20 loop
    j := join_with_code('ZZZZZZ');
    assert j ->> 'error' = 'invalid_code', format('tentativa %s: %s', i, j);
  end loop;
  -- à 21.ª já nem o código certo entra
  j := join_with_code(e.code);
  assert j = jsonb_build_object('error', 'too_many_attempts'), 'devia bloquear: ' || j::text;
  assert my_space() is null, 'X entrou apesar do bloqueio';
  -- a tabela não se lê nem se limpa de fora
  perform tests.throws('select count(*) from code_attempts', '%permission denied%');
  perform tests.throws('delete from code_attempts', '%permission denied%');

  -- o limite é por conta: Y não é afetada
  perform tests.as_user(y);
  j := join_with_code('ZZZZZZ');
  assert j ->> 'error' = 'invalid_code', 'Y não devia estar bloqueada';

  -- passada uma hora, X volta a poder entrar
  perform tests.as_admin();
  select count(*) into n from code_attempts where user_id = x; assert n = 20, 'as tentativas bloqueadas não contam';
  update code_attempts set attempted_at = now() - interval '61 minutes' where user_id = x;
  perform tests.as_user(x);
  j := join_with_code(e.code);
  assert j -> 'space' ->> 'id' = e.id::text, 'X devia entrar passada uma hora: ' || j::text;

  -- a limpeza diária apaga as tentativas com mais de um dia, e só essas
  perform tests.as_admin();
  update code_attempts set attempted_at = now() - interval '25 hours' where user_id = x;
  perform tests.as_service(); perform daily_cleanup(); perform tests.as_admin();
  select count(*) into n from code_attempts where user_id = x; assert n = 0, 'tentativas antigas por apagar';
  select count(*) into n from code_attempts where user_id = y; assert n = 1, 'apagou tentativas recentes';
end $$;

-- daily_cleanup: um espaço à espera do par (aberto, com quem o criou) não é apagado; sem ninguém, é
do $$
declare r uuid := tests.make_user('r94@t', 'R'); m uuid := tests.make_user('m94@t', 'M', 'she');
  e spaces; j jsonb; n int;
begin
  perform tests.as_user(r); e := create_space();
  perform tests.as_service(); j := daily_cleanup(); perform tests.as_admin();
  select count(*) into n from spaces where id = e.id; assert n = 1, 'apagou um espaço à espera do par';
  -- o par entra e a limpeza seguinte não lhes tira o espaço
  perform tests.as_user(m); perform tests.join_space_code(e.code);
  perform tests.as_service(); j := daily_cleanup(); perform tests.as_admin();
  assert (j ->> 'spaces')::int = 0, 'não devia apagar nenhum espaço: ' || j::text;
  select count(*) into n from members where space_id = e.id and status = 'active'; assert n = 2, 'perderam o espaço';
  -- conta apagada sem passar pela função (as linhas de membros vão em cascata): o espaço, aberto e sem ninguém, é apagado
  delete from auth.users where id in (r, m);
  perform tests.as_service(); j := daily_cleanup(); perform tests.as_admin();
  assert (j ->> 'spaces')::int = 1, 'devia apagar o espaço sem ninguém: ' || j::text;
  select count(*) into n from spaces where id = e.id; assert n = 0, 'o espaço sem ninguém ficou';
end $$;

-- profiles_read com quem está em dois espaços: arquivado com quem saiu, ativo com o par de agora
do $$
declare r uuid := tests.make_user('r95@t', 'R'); x uuid := tests.make_user('x95@t', 'X', 'she');
  m uuid := tests.make_user('m95@t', 'M', 'she'); e1 spaces; e2 spaces; n int; est text;
begin
  perform tests.as_user(r); e1 := create_space();
  perform tests.as_user(x); perform tests.join_space_code(e1.code);
  -- X sai; R fica só no espaço fechado e cria outro (o primeiro passa a arquivado)
  perform tests.as_service(); perform leave_space_db(x, e1.id);
  perform tests.as_user(r); e2 := create_space();
  assert e2.id <> e1.id, 'devia criar um espaço novo';
  perform tests.as_user(m); perform tests.join_space_code(e2.code);
  perform tests.as_admin();
  select status into est from members where space_id = e1.id and user_id = r; assert est = 'archived';
  select status into est from members where space_id = e1.id and user_id = x; assert est = 'left';

  -- R lê o seu perfil e o da M (par de agora), não o de X (saiu do espaço arquivado)
  perform tests.as_user(r);
  select count(*) into n from profiles; assert n = 2, format('R devia ler 2 perfis, leu %s', n);
  select count(*) into n from profiles where user_id = m; assert n = 1, 'R devia ler o perfil da M';
  select count(*) into n from profiles where user_id = x; assert n = 0, 'R ainda lê o perfil de quem saiu';
  -- R continua a ver os dois espaços
  select count(*) into n from spaces; assert n = 2, 'R devia ver o espaço arquivado e o ativo';

  -- M só lê o seu e o de R; não chega a X pelo espaço antigo de R
  perform tests.as_user(m);
  select count(*) into n from profiles; assert n = 2, format('M devia ler 2 perfis, leu %s', n);
  select count(*) into n from profiles where user_id = x; assert n = 0, 'M lê o perfil do ex-par de R';
  select count(*) into n from spaces; assert n = 1, 'M vê o espaço antigo de R';

  -- X só lê o seu
  perform tests.as_user(x);
  select count(*) into n from profiles; assert n = 1, format('X devia ler só o seu perfil, leu %s', n);
  perform tests.as_admin();

  -- com os dois arquivados no espaço antigo (X não saiu, só mudou de espaço), R lê os dois
  update members set status = 'archived' where space_id = e1.id and user_id = x;
  perform tests.as_user(r);
  select count(*) into n from profiles; assert n = 3, format('R devia ler 3 perfis, leu %s', n);
  perform tests.as_user(m);
  select count(*) into n from profiles where user_id = x; assert n = 0, 'M lê o perfil de X sem espaço em comum';
  perform tests.as_admin();
end $$;
