-- Perfis, espaços e convite.

-- criar_e_entrar
do $$
declare r uuid := tests.utilizador('r1@t', 'R'); m uuid := tests.utilizador('m1@t', 'M', 'ela');
  e espacos; e2 espacos; n int;
begin
  perform tests.como(r);
  e := criar_espaco();
  assert e.codigo ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$', 'código fora do alfabeto: ' || e.codigo;
  perform tests.como(m);
  e2 := tests.entrar(lower(e.codigo) || ' ');
  assert e2.id = e.id;
  perform tests.como_admin();
  select count(*) into n from membros where espaco_id = e.id and estado = 'ativo';
  assert n = 2, 'esperavam-se 2 membros ativos';
  perform tests.como(r);
  assert par_de(e.id, r) = m, 'par de R devia ser M';
  assert par_de(e.id, m) = r, 'par de M devia ser R';
  assert meu_espaco() = e.id;
  perform tests.como_admin();
end $$;

-- criar_e_idempotente
do $$
declare r uuid := tests.utilizador('r2@t', 'R'); a espacos; b espacos;
begin
  perform tests.como(r);
  a := criar_espaco(); b := criar_espaco();
  assert a.id = b.id;
  perform tests.como_admin();
end $$;

-- criar_espaco com espaço fechado: arquiva e cria novo
do $$
declare r uuid := tests.utilizador('r2b@t', 'R'); a espacos; b espacos; est text;
begin
  perform tests.como(r);
  a := criar_espaco();
  perform tests.como_admin();
  update espacos set fechado = true where id = a.id;
  perform tests.como(r);
  b := criar_espaco();
  assert b.id <> a.id;
  perform tests.como_admin();
  select estado into est from membros where espaco_id = a.id and user_id = r;
  assert est = 'arquivado';
end $$;

-- terceiro_nao_entra
do $$
declare r uuid := tests.utilizador('r3@t', 'R'); m uuid := tests.utilizador('m3@t', 'M');
  x uuid := tests.utilizador('x3@t', 'X'); e espacos;
begin
  perform tests.como(r); e := criar_espaco();
  perform tests.como(m); perform tests.entrar(e.codigo);
  perform tests.como(x);
  perform tests.erro(format('select tests.entrar(%L)', e.codigo), 'espaco_cheio');
  perform tests.como_admin();
end $$;

-- proprio_codigo
do $$
declare r uuid := tests.utilizador('r4@t', 'R'); e espacos;
begin
  perform tests.como(r); e := criar_espaco();
  perform tests.erro(format('select tests.entrar(%L)', e.codigo), 'proprio_espaco');
  perform tests.como_admin();
end $$;

-- codigo_inexistente e fechado
do $$
declare r uuid := tests.utilizador('r5@t', 'R'); y uuid := tests.utilizador('y5@t', 'Y'); e espacos;
begin
  perform tests.como(r);
  perform tests.erro($q$select tests.entrar('ZZZZZZ')$q$, 'codigo_invalido');
  perform tests.como(y); e := criar_espaco();
  perform tests.como_admin();
  update espacos set fechado = true where id = e.id;
  perform tests.como(r);
  perform tests.erro(format('select tests.entrar(%L)', e.codigo), 'codigo_invalido');
  perform tests.como_admin();
end $$;

-- sozinho_entra_noutro
do $$
declare x uuid := tests.utilizador('x6@t', 'X'); y uuid := tests.utilizador('y6@t', 'Y');
  ex espacos; ey espacos; antigo text; novo text;
begin
  perform tests.como(x); ex := criar_espaco();
  perform tests.como(y); ey := criar_espaco();
  perform tests.como(x); perform tests.entrar(ey.codigo);
  perform tests.como_admin();
  select estado into antigo from membros where espaco_id = ex.id and user_id = x;
  select estado into novo from membros where espaco_id = ey.id and user_id = x;
  assert antigo = 'arquivado', 'antigo: ' || antigo;
  assert novo = 'ativo', 'novo: ' || novo;
end $$;

-- ja_tem_par
do $$
declare a uuid := tests.utilizador('a7@t', 'A'); b uuid := tests.utilizador('b7@t', 'B');
  c uuid := tests.utilizador('c7@t', 'C'); ea espacos; ec espacos;
begin
  perform tests.como(a); ea := criar_espaco();
  perform tests.como(c); ec := criar_espaco();
  perform tests.como(b); perform tests.entrar(ea.codigo);
  -- a e b têm par; a tenta entrar noutro
  perform tests.como(a);
  perform tests.erro(format('select tests.entrar(%L)', ec.codigo), 'ja_tem_par');
  perform tests.erro('select criar_espaco()', 'ja_tem_par');
  perform tests.como_admin();
end $$;

-- sem_perfil
do $$
declare u uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values (u, 'sp@t');
  perform tests.como(u);
  perform tests.erro('select criar_espaco()', 'sem_perfil');
  perform tests.como_admin();
end $$;

-- estranho_nao_le
do $$
declare r uuid := tests.utilizador('r8@t', 'R'); x uuid := tests.utilizador('x8@t', 'X'); n int;
begin
  perform tests.como(r); perform criar_espaco();
  perform tests.como(x);
  select count(*) into n from espacos; assert n = 0, 'X vê espaços';
  select count(*) into n from membros; assert n = 0, 'X vê membros';
  select count(*) into n from perfis where user_id = r; assert n = 0, 'X vê perfil de R';
  select count(*) into n from perfis where user_id = x; assert n = 1, 'X devia ver o seu perfil';
  perform tests.como_admin();
end $$;

-- perfil do par é visível
do $$
declare r uuid := tests.utilizador('r8b@t', 'R'); m uuid := tests.utilizador('m8b@t', 'M'); e espacos; n int;
begin
  perform tests.como(r); e := criar_espaco();
  perform tests.como(m); perform tests.entrar(e.codigo);
  select count(*) into n from perfis where user_id = r; assert n = 1, 'M devia ver o perfil de R';
  perform tests.como(r);
  select count(*) into n from perfis where user_id = m; assert n = 1, 'R devia ver o perfil de M';
  perform tests.como_admin();
end $$;

-- nome_do_espaco
do $$
declare r uuid := tests.utilizador('r9@t', 'R'); m uuid := tests.utilizador('m9@t', 'M');
  x uuid := tests.utilizador('x9@t', 'X'); e espacos; v text; n int;
begin
  perform tests.como(r); e := criar_espaco();
  perform tests.como(m); perform tests.entrar(e.codigo);
  update espacos set nome = 'Nosso Caminho' where id = e.id;
  perform tests.como(r);
  select nome into v from espacos where id = e.id;
  assert v = 'Nosso Caminho', 'R devia ver o nome';
  perform tests.erro(format('update espacos set nome = %L where id = %L', repeat('a', 31), e.id), '%check%');
  perform tests.erro(format('update espacos set plano = %L where id = %L', 'pago', e.id), '%permission denied%');
  perform tests.erro(format('update espacos set codigo = %L where id = %L', 'AAAAAA', e.id), '%permission denied%');
  -- icone_foto tem de começar pelo id do espaço
  perform tests.erro(format('update espacos set icone_foto = %L where id = %L', 'outro/x.jpg', e.id), '%row-level security%');
  update espacos set icone_foto = e.id || '/icone.jpg', icone_cor = 'rosa', icone_emoji = '💙' where id = e.id;
  perform tests.como(x);
  update espacos set nome = 'Intruso' where id = e.id;
  get diagnostics n = row_count;
  assert n = 0, 'X não devia atualizar nada';
  perform tests.erro('insert into membros (espaco_id, user_id, estado) values (gen_random_uuid(), gen_random_uuid(), ''ativo'')', '%permission denied%');
  perform tests.erro('delete from espacos', '%permission denied%');
  perform tests.como_admin();
end $$;

-- fuso_invalido e guardar_perfil
do $$
declare r uuid := tests.utilizador('r10@t', 'R'); u uuid := gen_random_uuid(); p perfis;
begin
  perform tests.como(r);
  perform tests.erro($q$select guardar_perfil('R','ele','Marte/Base')$q$, 'fuso_invalido');
  p := guardar_perfil('  Roberto ', 'ele', 'Europe/Lisbon');
  assert p.nome = 'Roberto' and p.lembrete_hora = '21:00' and p.lembrete_ativo;
  perform tests.como_admin();
  insert into auth.users (id, email) values (u, 'n10@t');
  perform tests.como(u);
  p := guardar_perfil('Marina', 'ela', 'Europe/Lisbon');
  assert p.user_id = u;
  perform tests.erro($q$select guardar_perfil('   ','ele','Europe/Lisbon')$q$, '%check%');
  perform tests.como_admin();
end $$;

-- dispositivos: só os próprios
do $$
declare r uuid := tests.utilizador('r11@t', 'R'); x uuid := tests.utilizador('x11@t', 'X'); n int;
begin
  perform tests.como(r);
  perform registar_dispositivo('ExponentPushToken[tok1]', 'ios');
  -- escrever na tabela à mão (para si ou para outra conta) deixou de ser possível: só pela função
  perform tests.erro(format('insert into dispositivos (token, user_id, plataforma) values (%L, %L, %L)', 'ExponentPushToken[tok2]', x, 'ios'), '%permission denied%');
  perform tests.como(x);
  select count(*) into n from dispositivos; assert n = 0;
  perform tests.como_admin();
end $$;

-- anon não executa as RPCs
do $$ begin
  execute 'set role anon';
  perform tests.erro('select criar_espaco()', '%permission denied%');
  perform tests.como_admin();
end $$;

-- perfis: escrita direta limitada aos lembretes
do $$
declare r uuid := tests.utilizador('r12@t', 'R'); v time;
begin
  perform tests.como(r);
  perform tests.erro($q$update perfis set fuso = 'Marte/Base'$q$, '%permission denied%');
  perform tests.erro($q$update perfis set nome = 'Outro'$q$, '%permission denied%');
  perform tests.erro($q$update perfis set ultimo_lembrete = current_date$q$, '%permission denied%');
  perform tests.erro(format('insert into perfis (user_id, nome, tratamento, fuso) values (%L, %L, %L, %L)', gen_random_uuid(), 'Z', 'ele', 'Marte/Base'), '%permission denied%');
  update perfis set lembrete_hora = '20:30' where user_id = r;
  select lembrete_hora into v from perfis where user_id = r;
  assert v = '20:30', 'lembrete_hora devia mudar';
  perform tests.como_admin();
end $$;

-- espaço arquivado ao entrar noutro fica fechado: o código antigo deixa de servir
do $$
declare x uuid := tests.utilizador('x13@t', 'X'); y uuid := tests.utilizador('y13@t', 'Y');
  z uuid := tests.utilizador('z13@t', 'Z'); ex espacos; ey espacos;
begin
  perform tests.como(x); ex := criar_espaco();
  perform tests.como(y); ey := criar_espaco();
  perform tests.como(x); perform tests.entrar(ey.codigo);
  perform tests.como(z);
  perform tests.erro(format('select tests.entrar(%L)', ex.codigo), 'codigo_invalido');
  perform tests.como_admin();
end $$;
