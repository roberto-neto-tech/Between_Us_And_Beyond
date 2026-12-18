-- Perfis, espaços e convite.

-- criar_e_entrar
do $$
declare r uuid := tests.make_user('r1@t', 'R'); m uuid := tests.make_user('m1@t', 'M', 'she');
  e spaces; e2 spaces; n int;
begin
  perform tests.as_user(r);
  e := create_space();
  assert e.code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$', 'código fora do alfabeto: ' || e.code;
  perform tests.as_user(m);
  e2 := tests.join_space_code(lower(e.code) || ' ');
  assert e2.id = e.id;
  perform tests.as_admin();
  select count(*) into n from members where space_id = e.id and status = 'active';
  assert n = 2, 'esperavam-se 2 membros ativos';
  perform tests.as_user(r);
  assert private.partner_of(e.id, r) = m, 'par de R devia ser M';
  assert private.partner_of(e.id, m) = r, 'par de M devia ser R';
  assert my_space() = e.id;
  perform tests.as_admin();
end $$;

-- criar_e_idempotente
do $$
declare r uuid := tests.make_user('r2@t', 'R'); a spaces; b spaces;
begin
  perform tests.as_user(r);
  a := create_space(); b := create_space();
  assert a.id = b.id;
  perform tests.as_admin();
end $$;

-- create_space com espaço fechado: arquiva e cria novo
do $$
declare r uuid := tests.make_user('r2b@t', 'R'); a spaces; b spaces; est text;
begin
  perform tests.as_user(r);
  a := create_space();
  perform tests.as_admin();
  update spaces set closed = true where id = a.id;
  perform tests.as_user(r);
  b := create_space();
  assert b.id <> a.id;
  perform tests.as_admin();
  select status into est from members where space_id = a.id and user_id = r;
  assert est = 'archived';
end $$;

-- terceiro_nao_entra
do $$
declare r uuid := tests.make_user('r3@t', 'R'); m uuid := tests.make_user('m3@t', 'M');
  x uuid := tests.make_user('x3@t', 'X'); e spaces;
begin
  perform tests.as_user(r); e := create_space();
  perform tests.as_user(m); perform tests.join_space_code(e.code);
  perform tests.as_user(x);
  perform tests.throws(format('select tests.join_space_code(%L)', e.code), 'space_full');
  perform tests.as_admin();
end $$;

-- proprio_codigo
do $$
declare r uuid := tests.make_user('r4@t', 'R'); e spaces;
begin
  perform tests.as_user(r); e := create_space();
  perform tests.throws(format('select tests.join_space_code(%L)', e.code), 'own_space');
  perform tests.as_admin();
end $$;

-- codigo_inexistente e fechado
do $$
declare r uuid := tests.make_user('r5@t', 'R'); y uuid := tests.make_user('y5@t', 'Y'); e spaces;
begin
  perform tests.as_user(r);
  perform tests.throws($q$select tests.join_space_code('ZZZZZZ')$q$, 'invalid_code');
  perform tests.as_user(y); e := create_space();
  perform tests.as_admin();
  update spaces set closed = true where id = e.id;
  perform tests.as_user(r);
  perform tests.throws(format('select tests.join_space_code(%L)', e.code), 'invalid_code');
  perform tests.as_admin();
end $$;

-- sozinho_entra_noutro
do $$
declare x uuid := tests.make_user('x6@t', 'X'); y uuid := tests.make_user('y6@t', 'Y');
  ex spaces; ey spaces; antigo text; novo text;
begin
  perform tests.as_user(x); ex := create_space();
  perform tests.as_user(y); ey := create_space();
  perform tests.as_user(x); perform tests.join_space_code(ey.code);
  perform tests.as_admin();
  select status into antigo from members where space_id = ex.id and user_id = x;
  select status into novo from members where space_id = ey.id and user_id = x;
  assert antigo = 'archived', 'antigo: ' || antigo;
  assert novo = 'active', 'novo: ' || novo;
end $$;

-- already_paired
do $$
declare a uuid := tests.make_user('a7@t', 'A'); b uuid := tests.make_user('b7@t', 'B');
  c uuid := tests.make_user('c7@t', 'C'); ea spaces; ec spaces;
begin
  perform tests.as_user(a); ea := create_space();
  perform tests.as_user(c); ec := create_space();
  perform tests.as_user(b); perform tests.join_space_code(ea.code);
  -- a e b têm par; a tenta entrar noutro
  perform tests.as_user(a);
  perform tests.throws(format('select tests.join_space_code(%L)', ec.code), 'already_paired');
  perform tests.throws('select create_space()', 'already_paired');
  perform tests.as_admin();
end $$;

-- no_profile
do $$
declare u uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values (u, 'sp@t');
  perform tests.as_user(u);
  perform tests.throws('select create_space()', 'no_profile');
  perform tests.as_admin();
end $$;

-- estranho_nao_le
do $$
declare r uuid := tests.make_user('r8@t', 'R'); x uuid := tests.make_user('x8@t', 'X'); n int;
begin
  perform tests.as_user(r); perform create_space();
  perform tests.as_user(x);
  select count(*) into n from spaces; assert n = 0, 'X vê espaços';
  select count(*) into n from members; assert n = 0, 'X vê membros';
  select count(*) into n from profiles where user_id = r; assert n = 0, 'X vê perfil de R';
  select count(*) into n from profiles where user_id = x; assert n = 1, 'X devia ver o seu perfil';
  perform tests.as_admin();
end $$;

-- perfil do par é visível
do $$
declare r uuid := tests.make_user('r8b@t', 'R'); m uuid := tests.make_user('m8b@t', 'M'); e spaces; n int;
begin
  perform tests.as_user(r); e := create_space();
  perform tests.as_user(m); perform tests.join_space_code(e.code);
  select count(*) into n from profiles where user_id = r; assert n = 1, 'M devia ver o perfil de R';
  perform tests.as_user(r);
  select count(*) into n from profiles where user_id = m; assert n = 1, 'R devia ver o perfil de M';
  perform tests.as_admin();
end $$;

-- nome_do_espaco
do $$
declare r uuid := tests.make_user('r9@t', 'R'); m uuid := tests.make_user('m9@t', 'M');
  x uuid := tests.make_user('x9@t', 'X'); e spaces; v text; n int;
begin
  perform tests.as_user(r); e := create_space();
  perform tests.as_user(m); perform tests.join_space_code(e.code);
  update spaces set name = 'Nosso Caminho' where id = e.id;
  perform tests.as_user(r);
  select name into v from spaces where id = e.id;
  assert v = 'Nosso Caminho', 'R devia ver o nome';
  perform tests.throws(format('update spaces set name = %L where id = %L', repeat('a', 31), e.id), '%check%');
  perform tests.throws(format('update spaces set plan = %L where id = %L', 'paid', e.id), '%permission denied%');
  perform tests.throws(format('update spaces set code = %L where id = %L', 'AAAAAA', e.id), '%permission denied%');
  -- icon_photo tem de começar pelo id do espaço
  perform tests.throws(format('update spaces set icon_photo = %L where id = %L', 'outro/x.jpg', e.id), '%row-level security%');
  update spaces set icon_photo = e.id || '/icone.jpg', icon_color = 'pink', icon_emoji = '💙' where id = e.id;
  perform tests.as_user(x);
  update spaces set name = 'Intruso' where id = e.id;
  get diagnostics n = row_count;
  assert n = 0, 'X não devia atualizar nada';
  perform tests.throws('insert into members (space_id, user_id, status) values (gen_random_uuid(), gen_random_uuid(), ''active'')', '%permission denied%');
  perform tests.throws('delete from spaces', '%permission denied%');
  perform tests.as_admin();
end $$;

-- invalid_timezone e save_profile
do $$
declare r uuid := tests.make_user('r10@t', 'R'); u uuid := gen_random_uuid(); p profiles;
begin
  perform tests.as_user(r);
  perform tests.throws($q$select save_profile('R','he','Marte/Base')$q$, 'invalid_timezone');
  p := save_profile('  Roberto ', 'he', 'Europe/Lisbon');
  assert p.name = 'Roberto' and p.reminder_time = '21:00' and p.reminder_enabled;
  perform tests.as_admin();
  insert into auth.users (id, email) values (u, 'n10@t');
  perform tests.as_user(u);
  p := save_profile('Marina', 'she', 'Europe/Lisbon');
  assert p.user_id = u;
  perform tests.throws($q$select save_profile('   ','he','Europe/Lisbon')$q$, '%check%');
  perform tests.as_admin();
end $$;

-- dispositivos: só os próprios
do $$
declare r uuid := tests.make_user('r11@t', 'R'); x uuid := tests.make_user('x11@t', 'X'); n int;
begin
  perform tests.as_user(r);
  perform register_device('ExponentPushToken[tok1]', 'ios');
  -- escrever na tabela à mão (para si ou para outra conta) deixou de ser possível: só pela função
  perform tests.throws(format('insert into devices (token, user_id, platform) values (%L, %L, %L)', 'ExponentPushToken[tok2]', x, 'ios'), '%permission denied%');
  perform tests.as_user(x);
  select count(*) into n from devices; assert n = 0;
  perform tests.as_admin();
end $$;

-- anon não executa as RPCs
do $$ begin
  execute 'set role anon';
  perform tests.throws('select create_space()', '%permission denied%');
  perform tests.as_admin();
end $$;

-- perfis: escrita direta limitada aos lembretes
do $$
declare r uuid := tests.make_user('r12@t', 'R'); v time;
begin
  perform tests.as_user(r);
  perform tests.throws($q$update profiles set timezone = 'Marte/Base'$q$, '%permission denied%');
  perform tests.throws($q$update profiles set name = 'Outro'$q$, '%permission denied%');
  perform tests.throws($q$update profiles set last_reminder_date = current_date$q$, '%permission denied%');
  perform tests.throws(format('insert into profiles (user_id, name, pronoun, timezone) values (%L, %L, %L, %L)', gen_random_uuid(), 'Z', 'he', 'Marte/Base'), '%permission denied%');
  update profiles set reminder_time = '20:30' where user_id = r;
  select reminder_time into v from profiles where user_id = r;
  assert v = '20:30', 'reminder_time devia mudar';
  perform tests.as_admin();
end $$;

-- espaço arquivado ao entrar noutro fica fechado: o código antigo deixa de servir
do $$
declare x uuid := tests.make_user('x13@t', 'X'); y uuid := tests.make_user('y13@t', 'Y');
  z uuid := tests.make_user('z13@t', 'Z'); ex spaces; ey spaces;
begin
  perform tests.as_user(x); ex := create_space();
  perform tests.as_user(y); ey := create_space();
  perform tests.as_user(x); perform tests.join_space_code(ey.code);
  perform tests.as_user(z);
  perform tests.throws(format('select tests.join_space_code(%L)', ex.code), 'invalid_code');
  perform tests.as_admin();
end $$;
