-- Diário a dois às cegas.

-- Auxiliar: cria R e M (opcional) no mesmo espaço; devolve o id do espaço.
create function tests.casal(p_r uuid, p_m uuid) returns uuid language plpgsql as $$
declare e spaces;
begin
  perform tests.as_user(p_r); e := create_space();
  if p_m is not null then perform tests.as_user(p_m); perform tests.join_space_code(e.code); end if;
  perform tests.as_admin();
  return e.id;
end $$;

create function tests.today() returns date language sql as
$$ select (now() at time zone 'Europe/Lisbon')::date $$;

-- as_cegas
do $$
declare r uuid := tests.make_user('r1@t', 'R'); m uuid := tests.make_user('m1@t', 'M', 'she');
  e uuid := tests.casal(r, m); x record; n int;
begin
  perform tests.as_user(m); perform write_diary(tests.today(), 'segredo');
  perform tests.as_user(r);
  select count(*) into n from diary_days(); assert n = 1, 'R devia ver 1 dia';
  select * into x from diary_days();
  assert x.day = tests.today();
  assert x.partner_wrote, 'partner_wrote devia ser true';
  assert x.partner_text is null, 'texto do par revelado antes de R escrever';
  assert x.my_text is null;
  perform write_diary(tests.today(), 'o meu');
  select * into x from diary_days();
  assert x.partner_text = 'segredo', 'texto do par devia aparecer: ' || coalesce(x.partner_text, 'null');
  assert x.my_text = 'o meu';
  -- e M também vê o de R
  perform tests.as_user(m);
  select * into x from diary_days();
  assert x.partner_text = 'o meu' and x.my_text = 'segredo';
  perform tests.as_admin();
end $$;

-- cliente_nao_le_tabela
do $$
declare r uuid := tests.make_user('r2@t', 'R'); e uuid := tests.casal(r, null);
begin
  perform tests.as_user(r);
  perform tests.throws('select * from diary_entries', 'permission denied%');
  perform tests.throws('select * from notifications', 'permission denied%');
  perform tests.throws(format('insert into diary_entries (space_id, author_id, day, body) values (%L, %L, current_date, %L)', e, r, 'x'), 'permission denied%');
  perform tests.throws('insert into notifications (recipient_id, kind) values (auth.uid(), ''reminder'')', 'permission denied%');
  perform tests.as_admin();
end $$;

-- procura_nao_revela
do $$
declare r uuid := tests.make_user('r3@t', 'R'); m uuid := tests.make_user('m3@t', 'M', 'she');
  e uuid := tests.casal(r, m); n int;
begin
  perform tests.as_user(m); perform write_diary(tests.today(), 'segredo');
  perform tests.as_user(r);
  select count(*) into n from diary_days(p_search => 'segredo');
  assert n = 0, 'a procura revelou o texto às cegas';
  select count(*) into n from diary_days(p_search => 'seg');
  assert n = 0, 'a procura parcial revelou o texto às cegas';
  -- depois de R escrever, já encontra
  perform write_diary(tests.today(), 'outra coisa');
  select count(*) into n from diary_days(p_search => 'SEGREDO');
  assert n = 1, 'devia encontrar depois de revelado';
  select count(*) into n from diary_days(p_search => 'outra');
  assert n = 1, 'devia encontrar o meu texto';
  perform tests.as_admin();
end $$;

-- limite_7_dias
do $$
declare r uuid := tests.make_user('r4@t', 'R'); e uuid := tests.casal(r, null);
begin
  perform tests.as_user(r);
  perform write_diary(tests.today() - 7, 'há uma semana');
  perform tests.throws(format('select write_diary(%L, %L)', tests.today() - 8, 'x'), 'day_out_of_range');
  perform tests.throws(format('select write_diary(%L, %L)', tests.today() + 1, 'x'), 'day_out_of_range');
  perform tests.throws(format('select write_diary(null, %L)', 'x'), 'day_out_of_range');
  perform tests.as_admin();
end $$;

-- fuso_define_o_dia
do $$
declare r uuid := tests.make_user('r5@t', 'R'); e uuid := tests.casal(r, null);
  kir date := (now() at time zone 'Pacific/Kiritimati')::date; n int;
begin
  perform tests.as_user(r);
  -- com o fuso de Lisboa, o dia de Kiritimati só é aceite se já for o mesmo dia em Lisboa
  if kir > tests.today() then
    perform tests.throws(format('select write_diary(%L, %L)', kir, 'x'), 'day_out_of_range');
  end if;
  perform save_profile('R', 'he', 'Pacific/Kiritimati');
  perform write_diary(kir, 'do outro lado do mundo');
  select count(*) into n from diary_days() where day = kir; assert n = 1;
  perform tests.as_admin();
end $$;

-- empty_text
do $$
declare r uuid := tests.make_user('r6@t', 'R'); e uuid := tests.casal(r, null);
begin
  perform tests.as_user(r);
  perform tests.throws(format('select write_diary(%L, %L)', tests.today(), '   '), 'empty_text');
  perform tests.throws(format('select write_diary(%L, null)', tests.today()), 'empty_text');
  perform tests.throws(format('select write_diary(%L, %L)', tests.today(), repeat('a', 2001)), 'text_too_long');
  perform write_diary(tests.today(), repeat('a', 2000));
  perform tests.as_admin();
end $$;

-- editar_nao_avisa
do $$
declare r uuid := tests.make_user('r7@t', 'Roberto'); m uuid := tests.make_user('m7@t', 'Marina', 'she');
  e uuid := tests.casal(r, m); n int; a notifications;
begin
  perform tests.as_user(r); perform write_diary(tests.today(), 'segredo');
  perform tests.as_admin();
  select count(*) into n from notifications where recipient_id = m; assert n = 1, 'esperava 1 aviso, há ' || n;
  select * into a from notifications where recipient_id = m;
  assert a.kind = 'partner_wrote', 'tipo: ' || a.kind;
  assert not (a.data::text like '%segredo%'), 'o aviso leva o texto';
  assert a.data = jsonb_build_object('author_name', 'Roberto', 'author_pronoun', 'he', 'day', tests.today()),
    'dados: ' || a.data::text;
  select count(*) into n from notifications where recipient_id = r; assert n = 0, 'R não devia receber aviso';
  perform tests.as_user(r); perform write_diary(tests.today(), 'segredo editado');
  perform tests.as_admin();
  select count(*) into n from notifications where recipient_id in (r, m); assert n = 1, 'editar criou outro aviso';
end $$;

-- aviso_revelado
do $$
declare r uuid := tests.make_user('r8@t', 'R'); m uuid := tests.make_user('m8@t', 'M', 'she');
  e uuid := tests.casal(r, m); t text;
begin
  perform tests.as_user(m); perform write_diary(tests.today(), 'primeiro');
  perform tests.as_user(r); perform write_diary(tests.today(), 'depois');
  perform tests.as_admin();
  select kind into t from notifications where recipient_id = m order by id desc limit 1;
  assert t = 'revealed', 'tipo: ' || coalesce(t, 'null');
  select kind into t from notifications where recipient_id = r order by id desc limit 1;
  assert t = 'partner_wrote', 'tipo para R: ' || coalesce(t, 'null');
end $$;

-- always_visible
do $$
declare r uuid := tests.make_user('r9@t', 'R'); m uuid := tests.make_user('m9@t', 'M', 'she');
  e uuid := tests.casal(r, m); x record;
begin
  insert into diary_entries (space_id, author_id, day, body, always_visible)
  values (e, m, '2024-05-01', 'importado', true);
  perform tests.as_user(r);
  select * into x from diary_days() where day = '2024-05-01';
  assert x.partner_text = 'importado', 'R devia ver a entrada importada';
  perform tests.as_admin();
end $$;

-- apagado_nao_aparece
do $$
declare r uuid := tests.make_user('r9b@t', 'R'); m uuid := tests.make_user('m9b@t', 'M', 'she');
  e uuid := tests.casal(r, m); x record;
begin
  insert into diary_entries (space_id, author_id, day, body, deleted, always_visible)
  values (e, m, '2024-05-02', 'apagado', true, true);
  insert into diary_entries (space_id, author_id, day, body) values (e, r, '2024-05-02', 'meu');
  perform tests.as_user(r);
  select * into x from diary_days() where day = '2024-05-02';
  assert x.partner_text is null and not x.partner_wrote, 'entrada apagada visível';
  perform tests.as_admin();
end $$;

-- sozinho_pode_escrever
do $$
declare r uuid := tests.make_user('r10@t', 'R'); e uuid := tests.casal(r, null); x record; n int;
begin
  perform tests.as_user(r); perform write_diary(tests.today(), 'sozinho');
  select * into x from diary_days();
  assert not x.partner_wrote and x.partner_text is null and x.my_text = 'sozinho';
  perform tests.as_admin();
  select count(*) into n from notifications where recipient_id = r; assert n = 0, 'não devia haver avisos';
end $$;

-- par_arquivado_nao_recebe_aviso
do $$
declare r uuid := tests.make_user('r10b@t', 'R'); m uuid := tests.make_user('m10b@t', 'M', 'she');
  e uuid := tests.casal(r, m); n int;
begin
  update members set status = 'archived' where space_id = e and user_id = m;
  perform tests.as_user(r); perform write_diary(tests.today(), 'ninguém lê');
  perform tests.as_admin();
  select count(*) into n from notifications where recipient_id in (r, m); assert n = 0, 'par arquivado recebeu aviso';
end $$;

-- space_closed e no_space
do $$
declare r uuid := tests.make_user('r10c@t', 'R'); e uuid := tests.casal(r, null);
  s uuid := tests.make_user('s10c@t', 'S');
begin
  update spaces set closed = true where id = e;
  perform tests.as_user(r);
  perform tests.throws(format('select write_diary(%L, %L)', tests.today(), 'x'), 'space_closed');
  perform tests.as_user(s);
  perform tests.throws(format('select write_diary(%L, %L)', tests.today(), 'x'), 'no_space');
  perform tests.throws('select * from diary_days()', 'no_space');
  perform tests.as_admin();
end $$;

-- estranho_bloqueado
do $$
declare r uuid := tests.make_user('r11@t', 'R'); m uuid := tests.make_user('m11@t', 'M', 'she');
  x uuid := tests.make_user('x11@t', 'X'); e uuid := tests.casal(r, m);
begin
  perform tests.as_user(r); perform write_diary(tests.today(), 'nosso');
  perform tests.as_user(x);
  perform tests.throws(format('select * from diary_days(p_space => %L)', e), 'no_space');
  perform tests.throws(format('select * from diary_stats(p_space => %L)', e), 'no_space');
  perform create_space();
  perform tests.throws(format('select * from diary_days(p_space => %L)', e), 'no_space');
  perform tests.as_admin();
end $$;

-- contador
do $$
declare r uuid := tests.make_user('r12@t', 'R'); m uuid := tests.make_user('m12@t', 'M', 'she');
  e uuid := tests.casal(r, m); n int;
begin
  perform tests.as_user(r);
  perform write_diary(tests.today(), 'a'); perform write_diary(tests.today() - 1, 'b');
  perform write_diary(tests.today() - 2, 'c');
  perform tests.as_user(m);
  perform write_diary(tests.today(), 'a'); perform write_diary(tests.today() - 1, 'b');
  select days_together into n from diary_stats(); assert n = 2, 'days_together M: ' || n;
  perform tests.as_user(r);
  select days_together into n from diary_stats(e); assert n = 2, 'days_together R: ' || n;
  perform tests.as_admin();
end $$;

-- paginacao
do $$
declare r uuid := tests.make_user('r13@t', 'R'); e uuid := tests.casal(r, null); d date[]; n int;
begin
  perform tests.as_user(r);
  for i in 0..5 loop perform write_diary(tests.today() - i, 'd' || i); end loop;
  select array_agg(day) into d from diary_days(p_limit => 2);
  assert d = array[tests.today(), tests.today() - 1], 'ordem/limite errados';
  select array_agg(day) into d from diary_days(p_before => tests.today() - 1, p_limit => 2);
  assert d = array[tests.today() - 2, tests.today() - 3], 'p_before errado';
  select count(*) into n from diary_days(p_limit => -5); assert n = 0;
  perform tests.as_admin();
end $$;
