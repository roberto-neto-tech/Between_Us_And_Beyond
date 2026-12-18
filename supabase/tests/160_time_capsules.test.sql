-- Cápsulas do tempo: cartas fechadas até ao dia (no fuso de quem recebe), abrir, avisos, sair,
-- exportar, resumo de Nós e limpeza.

create function tests.casal16(p_r uuid, p_m uuid) returns uuid language plpgsql as $$
declare e spaces;
begin
  perform tests.as_user(p_r); e := create_space();
  perform tests.as_user(p_m); perform tests.join_space_code(e.code);
  perform tests.as_admin();
  return e.id;
end $$;

-- O dia de hoje num fuso (por omissão o dos perfis de teste, Lisboa).
create function tests.hoje16(p_tz text default 'Europe/Lisbon') returns date language sql as
$$ select (now() at time zone p_tz)::date $$;

-- Uma cápsula escrita pelo caminho da app (`write_capsule`), como a conta `p_user`.
create function tests.capsula16(p_user uuid, p_title text, p_body text, p_open_on date default null)
returns uuid language plpgsql as $$
declare c uuid;
begin
  perform tests.as_user(p_user);
  c := write_capsule(p_title, p_body, coalesce(p_open_on, tests.hoje16() + 1));
  perform tests.as_admin();
  return c;
end $$;

-- Muda a data de abertura por fora das regras (como se os dias tivessem passado).
create function tests.chegou16(p_capsule uuid, p_open_on date) returns void
language sql security definer set search_path = public as
$$ update time_capsules set open_on = p_open_on where id = p_capsule $$;

create function tests.fuso16(p_user uuid, p_tz text) returns void
language sql security definer set search_path = public as
$$ update profiles set timezone = p_tz where user_id = p_user $$;

-- As 9h (ou outra hora) locais de um dia, num fuso.
create function tests.instante16(p_day date, p_time text, p_tz text default 'Europe/Lisbon') returns timestamptz
language sql as $$ select (p_day::text || ' ' || p_time)::timestamp at time zone p_tz $$;

-- cliente_nao_le_tabela
do $$
declare r uuid := tests.make_user('r160@t', 'R'); m uuid := tests.make_user('m160@t', 'M', 'she');
  e uuid := tests.casal16(r, m); c uuid := tests.capsula16(r, 'Para ti', 'segredo');
begin
  perform tests.as_user(m);
  perform tests.throws('select * from time_capsules', 'permission denied%');
  perform tests.throws(format('insert into time_capsules (space_id, author_id, recipient_id, title, body, open_on)
    values (%L, %L, %L, %L, %L, current_date)', e, m, r, 'x', 'x'), 'permission denied%');
  perform tests.throws('update time_capsules set open_on = current_date', 'permission denied%');
  perform tests.throws('delete from time_capsules', 'permission denied%');
  perform tests.as_admin();
  set role anon;
  perform tests.throws(format('select private.today_of(%L)', m), 'permission denied for schema private');
  perform tests.throws('select 1 from time_capsules limit 1', 'permission denied%');
  perform tests.throws('select * from capsules_list()', 'permission denied%');
  perform tests.throws(format('select * from open_capsule(%L)', c), 'permission denied%');
  perform tests.throws('select write_capsule(''x'', ''x'', current_date + 1)', 'permission denied%');
  perform tests.throws(format('select update_capsule(%L, ''x'', ''x'', current_date + 1)', c), 'permission denied%');
  perform tests.throws(format('select delete_capsule(%L)', c), 'permission denied%');
  perform tests.throws('select create_capsule_notices(now())', 'permission denied%');
  perform tests.as_admin();
end $$;

-- fechada_sem_texto
do $$
declare r uuid := tests.make_user('r161@t', 'R'); m uuid := tests.make_user('m161@t', 'M', 'she');
  e uuid := tests.casal16(r, m); x uuid := tests.make_user('x161@t', 'X'); ex spaces;
  c uuid := tests.capsula16(r, '  Para os teus anos  ', '  segredo do R  '); l record; t time_capsules; n int;
begin
  -- guarda-se aparado, para o par, no espaço dos dois
  select * into t from time_capsules where id = c;
  assert t.title = 'Para os teus anos' and t.body = 'segredo do R', row_to_json(t)::text;
  assert t.space_id = e and t.author_id = r and t.recipient_id = m and t.open_on = tests.hoje16() + 1
    and t.opened_at is null and t.ready_notified_at is null, row_to_json(t)::text;

  perform tests.as_user(m);
  select count(*) into n from capsules_list(); assert n = 1, 'M devia ver o envelope: ' || n;
  select * into l from capsules_list();
  assert l.id = c and l.title = 'Para os teus anos' and l.open_on = tests.hoje16() + 1
    and l.author_id = r and l.recipient_id = m, row_to_json(l)::text;
  assert l.body is null, 'a carta fechada chegou a quem a recebe';
  assert not l.ready and not l.editable and l.opened_at is null, row_to_json(l)::text;
  assert not (row_to_json(l)::text like '%segredo%'), 'a carta fechada chegou por outra coluna';

  perform tests.as_user(r);
  select * into l from capsules_list();
  assert l.body = 'segredo do R', 'quem escreveu devia ler a sua carta';
  assert not l.ready and l.editable, row_to_json(l)::text;
  select * into l from capsules_list(e);
  assert l.id = c, 'com o espaço dito também';

  -- quem não é do espaço não vê nada
  perform tests.as_user(x);
  perform tests.throws('select * from capsules_list()', 'no_space');
  perform tests.throws(format('select * from capsules_list(%L)', e), 'no_space');
  ex := create_space();
  select count(*) into n from capsules_list(); assert n = 0, 'X viu cápsulas alheias';
  perform tests.throws(format('select * from capsules_list(%L)', e), 'no_space');
  perform tests.throws(format('select * from open_capsule(%L)', c), 'not_found');
  perform tests.as_admin();
end $$;

-- open_antes_de_tempo
do $$
declare r uuid := tests.make_user('r162@t', 'R'); m uuid := tests.make_user('m162@t', 'M', 'she');
  e uuid := tests.casal16(r, m); c uuid := tests.capsula16(r, 'Para ti', 'segredo'); n int;
begin
  perform tests.as_user(m);
  perform tests.throws(format('select * from open_capsule(%L)', c), 'capsule_not_ready');
  -- quem escreveu não "abre" a sua
  perform tests.as_user(r);
  perform tests.throws(format('select * from open_capsule(%L)', c), 'not_found');
  perform tests.throws(format('select * from open_capsule(%L)', gen_random_uuid()), 'not_found');
  perform tests.as_admin();
  assert (select opened_at from time_capsules where id = c) is null;
  select count(*) into n from notifications where kind = 'capsule_opened' and recipient_id in (r, m);
  assert n = 0, 'avisou sem abrir';
end $$;

-- fuso_de_quem_recebe
do $$
declare r uuid := tests.make_user('r163@t', 'R'); m uuid := tests.make_user('m163@t', 'M', 'she');
  e uuid := tests.casal16(r, m); c uuid; c2 uuid; c3 uuid; l record;
begin
  -- quem escreve em Lisboa, quem recebe em Auckland: escrita antes, o dia chega primeiro a Auckland
  perform tests.fuso16(m, 'Pacific/Auckland');
  c := tests.capsula16(r, 'Para Auckland', 'segredo');
  perform tests.chegou16(c, tests.hoje16('Pacific/Auckland'));
  perform tests.as_user(m);
  select * into l from capsules_list() where id = c;
  assert l.ready and l.body = 'segredo', 'no dia de quem recebe devia estar para abrir: ' || row_to_json(l)::text;
  perform tests.as_user(r);
  select * into l from capsules_list() where id = c;
  assert not l.editable, 'pronta para quem recebe já não se edita';
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c, 'Outro', 'outro', tests.hoje16() + 5), 'capsule_locked');
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c, 'Outro', 'outro', tests.hoje16('Pacific/Auckland')),
    'capsule_locked');

  -- com fusos a 25 horas um do outro as datas nunca coincidem, a qualquer hora a que o teste corra.
  -- Quem recebe vai à frente: "amanhã" de quem escreve já é hoje (ou ontem) para quem recebe.
  perform tests.fuso16(r, 'Pacific/Pago_Pago'); perform tests.fuso16(m, 'Pacific/Kiritimati');
  assert tests.hoje16('Pacific/Kiritimati') > tests.hoje16('Pacific/Pago_Pago');
  perform tests.as_user(r);
  c2 := write_capsule('Para a frente', 'segredo da frente', tests.hoje16('Pacific/Pago_Pago') + 1);
  select * into l from capsules_list() where id = c2;
  assert not l.editable, 'já está pronta para quem recebe: ' || row_to_json(l)::text;
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c2, 'Outro', 'outro', tests.hoje16('Pacific/Pago_Pago') + 1),
    'capsule_locked');
  perform tests.as_user(m);
  select * into l from capsules_list() where id = c2;
  assert l.ready and l.body = 'segredo da frente', row_to_json(l)::text;
  select * into l from open_capsule(c2);
  assert l.opened_at is not null and l.body = 'segredo da frente';

  -- Quem recebe vai atrás: no dia de quem escreve ainda não é o dia para quem recebe
  perform tests.fuso16(r, 'Pacific/Kiritimati'); perform tests.fuso16(m, 'Pacific/Pago_Pago');
  perform tests.as_user(r);
  c3 := write_capsule('Para trás', 'segredo de trás', tests.hoje16('Pacific/Kiritimati') + 1);
  perform tests.as_admin();
  perform tests.chegou16(c3, tests.hoje16('Pacific/Kiritimati'));
  perform tests.as_user(m);
  select * into l from capsules_list() where id = c3;
  assert not l.ready and l.body is null, 'o texto saiu antes do dia de quem recebe: ' || row_to_json(l)::text;
  perform tests.throws(format('select * from open_capsule(%L)', c3), 'capsule_not_ready');
  assert (select capsules_to_open from nos_summary()) = 0, 'o resumo contou antes do dia de quem recebe';
  perform tests.as_user(r);
  select * into l from capsules_list() where id = c3;
  assert l.editable, 'ainda não está pronta para quem recebe: edita-se';
  -- (F7) a data fica: mesmo sendo "hoje" para quem escreve, mexer só no texto não falha
  perform update_capsule(c3, 'Para trás, afinada', 'segredo de trás', tests.hoje16('Pacific/Kiritimati'));
  -- mudar a data continua a ter de ser de amanhã (de quem escreve) em diante
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c3, 'x', 'x', tests.hoje16('Pacific/Kiritimati') - 1),
    'open_date_out_of_range');
  perform tests.as_admin();
  assert (select title from time_capsules where id = c3) = 'Para trás, afinada';
end $$;

-- datas
do $$
declare r uuid := tests.make_user('r164@t', 'R'); m uuid := tests.make_user('m164@t', 'M', 'she');
  e uuid := tests.casal16(r, m); h date := tests.hoje16(); c uuid; n int;
begin
  perform tests.as_user(r);
  perform tests.throws(format('select write_capsule(%L, %L, %L)', 't', 'c', h), 'open_date_out_of_range');
  perform tests.throws(format('select write_capsule(%L, %L, %L)', 't', 'c', h - 1), 'open_date_out_of_range');
  perform tests.throws('select write_capsule(''t'', ''c'', null)', 'open_date_out_of_range');
  c := write_capsule('amanhã', 'c', h + 1);
  perform write_capsule('dez anos', 'c', (h + interval '10 years')::date);
  perform tests.throws(format('select write_capsule(%L, %L, %L)', 't', 'c', (h + interval '10 years')::date + 1),
    'open_date_out_of_range');
  -- ao editar, as mesmas datas
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c, 't', 'c', h), 'open_date_out_of_range');
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c, 't', 'c', (h + interval '10 years')::date + 1),
    'open_date_out_of_range');
  perform tests.throws(format('select update_capsule(%L, %L, %L, null)', c, 't', 'c'), 'open_date_out_of_range');
  perform update_capsule(c, 'depois', 'c2', h + 30);
  perform tests.as_admin();
  select count(*) into n from time_capsules where space_id = e; assert n = 2, 'só as válidas se guardam: ' || n;
  assert (select open_on from time_capsules where id = c) = h + 30
    and (select title || '/' || body from time_capsules where id = c) = 'depois/c2';
  -- conta-se no fuso de quem escreve: para quem está um dia à frente, o "amanhã" de Lisboa pode já ser hoje
  perform tests.fuso16(r, 'Pacific/Kiritimati');
  perform tests.as_user(r);
  perform tests.throws(format('select write_capsule(%L, %L, %L)', 't', 'c', tests.hoje16('Pacific/Kiritimati')),
    'open_date_out_of_range');
  perform write_capsule('amanhã de lá', 'c', tests.hoje16('Pacific/Kiritimati') + 1);
  perform tests.as_admin();
end $$;

-- sem_par
do $$
declare r uuid := tests.make_user('r165@t', 'R'); m uuid := tests.make_user('m165@t', 'M', 'she');
  s uuid := tests.make_user('s165@t', 'S'); e uuid; es spaces; c uuid; n int;
begin
  -- sem espaço
  perform tests.as_user(s);
  perform tests.throws(format('select write_capsule(%L, %L, %L)', 't', 'c', tests.hoje16() + 1), 'no_space');
  -- sozinho no espaço
  es := create_space();
  perform tests.throws(format('select write_capsule(%L, %L, %L)', 't', 'c', tests.hoje16() + 1), 'no_partner');
  select count(*) into n from capsules_list(); assert n = 0;
  perform tests.as_admin();
  -- o par saiu: o espaço fechou
  e := tests.casal16(r, m);
  c := tests.capsula16(r, 'Antes', 'antes de ela sair');
  perform tests.as_service(); perform leave_space_db(m, e);
  perform tests.as_user(r);
  perform tests.throws(format('select write_capsule(%L, %L, %L)', 't', 'c', tests.hoje16() + 1), 'space_closed');
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c, 't', 'c', tests.hoje16() + 1), 'space_closed');
  -- continua a ler a sua, e pode apagá-la
  assert (select body from capsules_list()) = 'antes de ela sair';
  perform delete_capsule(c);
  select count(*) into n from capsules_list(); assert n = 0;
  perform tests.as_admin();
  select count(*) into n from time_capsules where space_id in (e, es.id); assert n = 0, 'ficaram cápsulas: ' || n;
end $$;

-- limites
do $$
declare r uuid := tests.make_user('r166@t', 'R'); m uuid := tests.make_user('m166@t', 'M', 'she');
  e uuid := tests.casal16(r, m); d date := tests.hoje16() + 1; c uuid; n int;
begin
  perform tests.as_user(r);
  c := write_capsule(repeat('t', 60), repeat('c', 5000), d);
  perform write_capsule('  ' || repeat('t', 60) || '  ', '  ' || repeat('c', 5000) || '  ', d); -- conta depois de aparar
  perform tests.throws(format('select write_capsule(%L, %L, %L)', repeat('t', 61), 'c', d), 'title_too_long');
  perform tests.throws(format('select write_capsule(%L, %L, %L)', 't', repeat('c', 5001), d), 'text_too_long');
  perform tests.throws(format('select write_capsule(%L, %L, %L)', '   ', 'c', d), 'empty_title');
  perform tests.throws(format('select write_capsule(null, %L, %L)', 'c', d), 'empty_title');
  perform tests.throws(format('select write_capsule(%L, %L, %L)', 't', '   ', d), 'empty_text');
  perform tests.throws(format('select write_capsule(%L, null, %L)', 't', d), 'empty_text');
  -- ao editar, os mesmos limites (com a data igual)
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c, repeat('t', 61), 'c', d), 'title_too_long');
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c, 't', repeat('c', 5001), d), 'text_too_long');
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c, '', 'c', d), 'empty_title');
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c, 't', '', d), 'empty_text');
  perform tests.as_admin();
  select count(*) into n from time_capsules where space_id = e; assert n = 2, 'só as válidas se guardam: ' || n;
  assert (select count(*) from time_capsules where space_id = e and char_length(title) = 60 and char_length(body) = 5000) = 2,
    'devia guardar aparado';
  -- as regras da tabela valem também para o serviço
  perform tests.throws(format('insert into time_capsules (space_id, author_id, recipient_id, title, body, open_on)
    values (%L, %L, %L, %L, %L, current_date)', e, r, m, repeat('t', 61), 'c'), '%check constraint%');
  perform tests.throws(format('insert into time_capsules (space_id, author_id, recipient_id, title, body, open_on)
    values (%L, %L, %L, %L, %L, current_date)', e, r, m, 't', repeat('c', 5001)), '%check constraint%');
  perform tests.throws(format('insert into time_capsules (space_id, author_id, recipient_id, title, body, open_on)
    values (%L, %L, %L, %L, %L, current_date)', e, r, r, 't', 'c'), '%check constraint%');
end $$;

-- so_o_autor
do $$
declare r uuid := tests.make_user('r167@t', 'R'); m uuid := tests.make_user('m167@t', 'M', 'she');
  e uuid := tests.casal16(r, m); x uuid := tests.make_user('x167@t', 'X'); ex spaces;
  c uuid := tests.capsula16(r, 'Do R', 'segredo do R'); d date := tests.hoje16() + 1; t time_capsules; n int;
begin
  perform tests.as_user(m);
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c, 'Da M', 'mudada', d), 'not_found');
  perform tests.throws(format('select delete_capsule(%L)', c), 'not_found');
  perform tests.as_user(x); ex := create_space();
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c, 'Do X', 'mudada', d), 'not_found');
  perform tests.throws(format('select delete_capsule(%L)', c), 'not_found');
  perform tests.as_user(r);
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', gen_random_uuid(), 't', 'c', d), 'not_found');
  perform tests.throws(format('select delete_capsule(%L)', gen_random_uuid()), 'not_found');
  perform tests.as_admin();
  select * into t from time_capsules where id = c;
  assert t.title = 'Do R' and t.body = 'segredo do R', 'alguém mexeu na cápsula do R';

  -- quem escreveu edita e apaga
  update time_capsules set updated_at = now() - interval '1 hour' where id = c;
  perform tests.as_user(r);
  perform update_capsule(c, '  Do R, afinada ', ' segredo novo ', d + 3);
  perform tests.as_admin();
  select * into t from time_capsules where id = c;
  assert t.title = 'Do R, afinada' and t.body = 'segredo novo' and t.open_on = d + 3, row_to_json(t)::text;
  assert t.updated_at = now() and t.author_id = r and t.recipient_id = m, row_to_json(t)::text;
  perform tests.as_user(r);
  perform delete_capsule(c);
  perform tests.as_admin();
  select count(*) into n from time_capsules where id = c; assert n = 0, 'R devia apagar a sua';
end $$;

-- abrir_avisa_uma_vez
do $$
declare r uuid := tests.make_user('r168@t', 'Rui'); m uuid := tests.make_user('m168@t', 'Mia', 'she');
  e uuid := tests.casal16(r, m); c uuid := tests.capsula16(r, 'Título secreto', 'texto secreto');
  l record; quando timestamptz; a notifications; n int;
begin
  perform tests.chegou16(c, tests.hoje16());
  perform tests.as_user(m);
  select * into l from capsules_list();
  assert l.ready and l.body = 'texto secreto' and l.opened_at is null, row_to_json(l)::text;
  select * into l from open_capsule(c);
  assert l.id = c and l.body = 'texto secreto' and l.title = 'Título secreto' and l.author_id = r and l.recipient_id = m
    and l.ready and not l.editable and l.opened_at is not null, row_to_json(l)::text;
  quando := l.opened_at;
  perform tests.as_admin();
  update time_capsules set opened_at = quando - interval '1 hour' where id = c; -- para se ver que não volta a marcar
  perform tests.as_user(m);
  select * into l from open_capsule(c);
  assert l.opened_at = quando - interval '1 hour' and l.body = 'texto secreto', 'abrir outra vez mudou a hora';
  select * into l from capsules_list();
  assert l.opened_at = quando - interval '1 hour';

  perform tests.as_admin();
  select count(*) into n from notifications where recipient_id in (r, m) and kind = 'capsule_opened';
  assert n = 1, 'esperava 1 aviso de aberta, deu ' || n;
  select * into a from notifications where recipient_id = r and kind = 'capsule_opened';
  assert a.data = jsonb_build_object('author_name', 'Mia', 'author_pronoun', 'she'), a.data::text;
  assert not (a.data ? 'title') and not (a.data ? 'body') and not (a.data::text like '%secret%'), 'o aviso leva texto';
  assert a.subject_id = m, 'o aviso devia apontar para quem abriu';

  -- quem escreveu lê-a aberta e já não a edita
  perform tests.as_user(r);
  select * into l from capsules_list();
  assert l.opened_at is not null and not l.editable and not l.ready and l.body = 'texto secreto', row_to_json(l)::text;
  perform tests.as_admin();
end $$;

-- abrir_sem_autor_ativo: se quem escreveu já não está ativo no espaço, abre-se sem aviso
do $$
declare r uuid := tests.make_user('r1681@t', 'R'); m uuid := tests.make_user('m1681@t', 'M', 'she');
  e uuid := tests.casal16(r, m); c uuid := tests.capsula16(r, 'Para ti', 'segredo'); l record; n int;
begin
  perform tests.chegou16(c, tests.hoje16());
  update members set status = 'archived' where space_id = e and user_id = r;
  perform tests.as_user(m);
  select * into l from open_capsule(c);
  assert l.opened_at is not null and l.body = 'segredo';
  perform tests.as_admin();
  select count(*) into n from notifications where recipient_id = r and kind = 'capsule_opened';
  assert n = 0, 'avisou quem já não está ativo no espaço';
end $$;

-- aberta_fica
do $$
declare r uuid := tests.make_user('r169@t', 'R'); m uuid := tests.make_user('m169@t', 'M', 'she');
  e uuid := tests.casal16(r, m); c uuid := tests.capsula16(r, 'Para ti', 'segredo');
  c2 uuid := tests.capsula16(r, 'Outra', 'pronta, por abrir'); n int;
begin
  perform tests.chegou16(c, tests.hoje16()); perform tests.chegou16(c2, tests.hoje16());
  perform tests.as_user(m); perform open_capsule(c);
  perform tests.as_user(r);
  perform tests.throws(format('select delete_capsule(%L)', c), 'capsule_locked');
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c, 't', 'c', tests.hoje16() + 1), 'capsule_locked');
  -- (F5) pronta mas ainda por abrir: já não se edita, mas quem escreveu ainda a pode apagar
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c2, 't', 'c', tests.hoje16() + 1), 'capsule_locked');
  perform delete_capsule(c2);
  perform tests.as_admin();
  select count(*) into n from time_capsules where id = c and body = 'segredo'; assert n = 1, 'a aberta devia ficar';
  select count(*) into n from time_capsules where id = c2; assert n = 0, 'a pronta por abrir devia apagar-se';
end $$;

-- aviso_no_dia_as_9
do $$
declare r uuid := tests.make_user('r1610@t', 'Rui'); m uuid := tests.make_user('m1610@t', 'Mia', 'she');
  e uuid; d date := tests.hoje16() + 1; c uuid; c_nz uuid; c_aberta uuid; a notifications; n int;
  r2 uuid := tests.make_user('r1610b@t', 'R2'); m2 uuid := tests.make_user('m1610b@t', 'M2', 'she'); e2 uuid; c_saiu uuid;
begin
  delete from time_capsules; -- as dos blocos anteriores não entram nestas contas
  e := tests.casal16(r, m);
  c := tests.capsula16(r, 'Título secreto', 'texto secreto', d);

  perform tests.as_service();
  n := create_capsule_notices(tests.instante16(d - 1, '23:30')); assert n = 0, 'avisou na véspera: ' || n;
  n := create_capsule_notices(tests.instante16(d, '08:59')); assert n = 0, 'avisou antes das 9h: ' || n;
  n := create_capsule_notices(tests.instante16(d, '09:05')); assert n = 1, 'devia avisar às 9h05: ' || n;
  n := create_capsule_notices(tests.instante16(d, '09:06')); assert n = 0, 'avisou duas vezes: ' || n;
  n := create_capsule_notices(tests.instante16(d + 1, '10:00')); assert n = 0, 'avisou outra vez no dia seguinte: ' || n;
  perform tests.as_admin();
  select count(*) into n from notifications where recipient_id in (r, m) and kind = 'capsule_ready';
  assert n = 1, 'esperava 1 aviso, deu ' || n;
  select * into a from notifications where recipient_id = m and kind = 'capsule_ready';
  assert a.data = jsonb_build_object('capsule_id', c), a.data::text;
  assert not (a.data::text like '%secret%') and not (a.data::text like '%Rui%'), 'o aviso leva texto';
  assert a.sent_at is null;
  assert (select ready_notified_at from time_capsules where id = c) = tests.instante16(d, '09:05');

  -- as 9h são as de quem recebe: às 9h05 de Lisboa em Auckland já passa das 9h do mesmo dia (ou do
  -- seguinte); às 9h05 de Auckland ainda é véspera em Lisboa
  perform tests.fuso16(m, 'Pacific/Auckland');
  c_nz := tests.capsula16(r, 'Para Auckland', 'x', d + 2);
  perform tests.as_service();
  n := create_capsule_notices(tests.instante16(d + 2, '08:59', 'Pacific/Auckland')); assert n = 0, 'antes das 9h de lá: ' || n;
  n := create_capsule_notices(tests.instante16(d + 2, '09:05', 'Pacific/Auckland')); assert n = 1, 'às 9h05 de lá: ' || n;
  perform tests.as_admin();
  assert (tests.instante16(d + 2, '09:05', 'Pacific/Auckland') at time zone 'Europe/Lisbon')::date = d + 1,
    'em Lisboa ainda devia ser a véspera';
  perform tests.fuso16(m, 'Europe/Lisbon');

  -- já aberta (sem o aviso ter saído): não avisa
  c_aberta := tests.capsula16(r, 'Aberta', 'x', d + 3);
  update time_capsules set opened_at = now() where id = c_aberta;
  -- quem recebe já saiu do espaço: não avisa
  e2 := tests.casal16(r2, m2);
  c_saiu := tests.capsula16(r2, 'Para quem saiu', 'x', d + 3);
  perform tests.as_service(); perform leave_space_db(m2, e2);
  n := create_capsule_notices(tests.instante16(d + 3, '12:00')); assert n = 0, 'avisou uma aberta ou quem saiu: ' || n;
  perform tests.as_admin();
  assert (select ready_notified_at from time_capsules where id = c_saiu) is null;
end $$;

-- mudar_data_apaga_aviso_pendente
do $$
declare r uuid := tests.make_user('r1611@t', 'R'); m uuid := tests.make_user('m1611@t', 'M', 'she');
  e uuid; d date := tests.hoje16() + 1; c uuid; outra uuid; enviada uuid; apagada uuid; n int;
begin
  delete from time_capsules;
  e := tests.casal16(r, m);
  c := tests.capsula16(r, 'Para ti', 'segredo', d);
  outra := tests.capsula16(r, 'Outra', 'outra', d);
  enviada := tests.capsula16(r, 'Enviada', 'enviada', d);
  apagada := tests.capsula16(r, 'Apagada', 'apagada', d);
  -- (o aviso só existe antes do dia se o relógio de quem recebe mudar; aqui cria-se com a hora de amanhã)
  perform tests.as_service();
  n := create_capsule_notices(tests.instante16(d, '09:05')); assert n = 4, 'esperava 4 avisos: ' || n;
  perform tests.as_admin();
  update notifications set sent_at = now() where data ->> 'capsule_id' = enviada::text;

  -- mexer só no texto não toca no aviso
  perform tests.as_user(r);
  perform update_capsule(c, 'Para ti, afinada', 'segredo', d);
  perform tests.as_admin();
  select count(*) into n from notifications where kind = 'capsule_ready' and data ->> 'capsule_id' = c::text;
  assert n = 1, 'mexer no texto apagou o aviso';
  assert (select ready_notified_at from time_capsules where id = c) is not null;

  -- mudar a data apaga o pendente desta cápsula (só o dela) e volta a deixar avisar
  perform tests.as_user(r);
  perform update_capsule(c, 'Para ti, afinada', 'segredo', d + 10);
  perform update_capsule(enviada, 'Enviada', 'enviada', d + 10);
  perform delete_capsule(apagada);
  perform tests.as_admin();
  select count(*) into n from notifications where kind = 'capsule_ready' and data ->> 'capsule_id' = c::text;
  assert n = 0, 'o aviso pendente devia ser apagado ao mudar a data';
  assert (select ready_notified_at from time_capsules where id = c) is null, 'devia poder avisar outra vez';
  select count(*) into n from notifications where kind = 'capsule_ready' and data ->> 'capsule_id' = outra::text and sent_at is null;
  assert n = 1, 'apagou o aviso de outra cápsula';
  select count(*) into n from notifications where kind = 'capsule_ready' and data ->> 'capsule_id' = enviada::text;
  assert n = 1, 'um aviso já enviado fica';
  assert (select ready_notified_at from time_capsules where id = enviada) is null;
  select count(*) into n from notifications where kind = 'capsule_ready' and data ->> 'capsule_id' = apagada::text;
  assert n = 0, 'apagar a cápsula devia apagar o aviso pendente';

  -- e no dia novo avisa
  perform tests.as_service();
  n := create_capsule_notices(tests.instante16(d + 9, '12:00')); assert n = 0, 'avisou antes do dia novo: ' || n;
  n := create_capsule_notices(tests.instante16(d + 10, '09:00')); assert n = 2, 'devia avisar no dia novo: ' || n;
  perform tests.as_admin();
end $$;

-- sair_apaga_o_meu
do $$
declare r uuid := tests.make_user('r1612@t', 'Rui'); m uuid := tests.make_user('m1612@t', 'Mia', 'she');
  e uuid; d date := tests.hoje16() + 1; da_m uuid; da_m2 uuid; do_r uuid; do_r2 uuid; l record; a notifications; n int;
begin
  delete from time_capsules;
  e := tests.casal16(r, m);
  da_m := tests.capsula16(m, 'Da Mia', 'segredo da Mia', d);
  da_m2 := tests.capsula16(m, 'Da Mia, aberta', 'aberta da Mia', d);
  do_r := tests.capsula16(r, 'Do Rui', 'segredo do Rui', d);
  do_r2 := tests.capsula16(r, 'Do Rui, aberta', 'aberta do Rui', d);
  -- R abriu uma da M (aviso `capsule_opened` para M) e M abriu uma do R (aviso para R, que fica enviado)
  perform tests.chegou16(da_m2, tests.hoje16()); perform tests.chegou16(do_r2, tests.hoje16());
  perform tests.as_user(m); perform open_capsule(do_r2);
  perform tests.as_admin();
  update notifications set sent_at = now() where recipient_id = r and kind = 'capsule_opened';
  perform tests.as_user(r); perform open_capsule(da_m2);
  -- pendentes para R: `capsule_ready` da cápsula da M
  perform tests.as_service();
  n := create_capsule_notices(tests.instante16(d, '09:05')); assert n = 2, 'esperava 2 avisos de pronta: ' || n;
  perform tests.as_admin();
  select count(*) into n from notifications where recipient_id = r and sent_at is null and kind = 'capsule_ready';
  assert n = 1, 'falta o aviso pendente do R antes de sair: ' || n;
  select count(*) into n from notifications where recipient_id = m and sent_at is null and kind = 'capsule_ready';
  assert n = 1, 'falta o aviso pendente da M antes de sair: ' || n;

  perform tests.as_service(); perform leave_space_db(m, e); perform tests.as_admin();

  select count(*) into n from time_capsules where space_id = e and author_id = m;
  assert n = 0, 'as cápsulas de quem saiu ficaram: ' || n;
  select count(*) into n from time_capsules where space_id = e and author_id = r and recipient_id = m;
  assert n = 2, 'as do R para a M deviam ficar: ' || n;
  select count(*) into n from notifications where recipient_id = r and sent_at is null and kind in ('capsule_ready', 'capsule_opened');
  assert n = 0, 'ficaram avisos pendentes ligados às cápsulas de quem saiu: ' || n;
  -- e o `capsule_ready` pendente de quem saiu (da cápsula do R para ela) também não fica
  select count(*) into n from notifications where recipient_id = m and sent_at is null and kind = 'capsule_ready';
  assert n = 0, 'ficou o aviso pendente de quem saiu: ' || n;
  -- o aviso já enviado fica, sem o nome de quem saiu
  select * into a from notifications where recipient_id = r and sent_at is not null and kind = 'capsule_opened';
  assert found, 'o aviso enviado devia continuar';
  assert not (a.data ? 'author_name') and not (a.data ? 'author_pronoun') and a.subject_id is null,
    'o aviso enviado ainda tem o nome: ' || a.data::text;

  -- R fica só com o que é dele
  perform tests.as_user(r);
  select count(*) into n from capsules_list(); assert n = 2, 'R devia ter as suas 2 cápsulas, tem ' || n;
  for l in select * from capsules_list() loop
    assert l.author_id = r and l.body is not null and not (row_to_json(l)::text like '%Mia%'), 'ficou algo do par: ' || row_to_json(l)::text;
  end loop;
  -- quem saiu já não lê nem abre
  perform tests.as_user(m);
  perform tests.throws(format('select * from capsules_list(%L)', e), 'no_space');
  perform tests.throws(format('select * from open_capsule(%L)', do_r), 'not_found');
  assert (select capsules_to_open from nos_summary()) = 0;
  perform tests.as_admin();
end $$;

-- apagar_conta: as que escrevi vão com a conta; as que o par me escreveu são dele e ficam com ele
do $$
declare r uuid := tests.make_user('r1613@t', 'R'); m uuid := tests.make_user('m1613@t', 'M', 'she');
  e uuid := tests.casal16(r, m); d date := tests.hoje16() + 1;
  da_m uuid := tests.capsula16(m, 'Da M', 'x'); do_r uuid := tests.capsula16(r, 'Do R', 'carta do R');
  do_r2 uuid := tests.capsula16(r, 'Do R, outra', 'outra do R'); t time_capsules; l record; j jsonb; n int;
begin
  -- como `delete-account`: primeiro sai do espaço, depois a conta é apagada
  perform tests.as_service(); perform leave_space_db(m, e); perform tests.as_admin();
  delete from auth.users where id = m;
  select count(*) into n from time_capsules where id = da_m; assert n = 0, 'a da conta apagada ficou';
  select * into t from time_capsules where id = do_r;
  assert found and t.recipient_id is null and t.author_id = r and t.body = 'carta do R',
    'a carta do R devia ficar, sem destinatário: ' || row_to_json(t)::text;

  perform tests.as_user(r);
  select count(*) into n from capsules_list(); assert n = 2, 'R devia continuar a ver as suas 2: ' || n;
  select * into l from capsules_list() where id = do_r;
  assert l.body = 'carta do R' and l.recipient_id is null and l.ready is false and l.editable is false,
    row_to_json(l)::text;
  j := export_my_data();
  assert jsonb_array_length(j -> 'time_capsules') = 2 and j::text like '%carta do R%', (j -> 'time_capsules')::text;
  -- parada: não se edita, não avisa ninguém; quem a escreveu ainda a pode apagar
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', do_r, 't', 'c', d + 1), 'space_closed');
  perform tests.as_service();
  n := create_capsule_notices(tests.instante16(d + 1, '12:00'));
  perform tests.as_admin();
  assert (select count(*) from time_capsules where id in (do_r, do_r2) and ready_notified_at is not null) = 0,
    'avisou uma cápsula sem destinatário';
  perform tests.as_user(r);
  perform delete_capsule(do_r2);
  select count(*) into n from capsules_list(); assert n = 1;
  perform tests.as_admin();
end $$;

-- sem_destinatario_bloqueada: mesmo com o espaço aberto, sem quem a receba não se edita
do $$
declare r uuid := tests.make_user('r1613b@t', 'R'); m uuid := tests.make_user('m1613b@t', 'M', 'she');
  e uuid := tests.casal16(r, m); c uuid := tests.capsula16(r, 'Do R', 'x'); l record;
begin
  update time_capsules set recipient_id = null where id = c;
  perform tests.as_user(r);
  select * into l from capsules_list();
  assert l.editable is false and l.ready is false and l.body = 'x', row_to_json(l)::text;
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c, 't', 'c', tests.hoje16() + 1), 'capsule_locked');
  perform tests.as_admin();
end $$;

-- anterior_so_leitura: num espaço anterior (arquivado) lê-se, mas não se edita nem se apaga
do $$
declare r uuid := tests.make_user('r1613c@t', 'R'); m uuid := tests.make_user('m1613c@t', 'M', 'she');
  e uuid := tests.casal16(r, m); c uuid := tests.capsula16(r, 'Do R', 'antiga'); novo spaces; n int;
begin
  -- o par saiu; o R começa um espaço novo e o anterior fica arquivado para ele
  perform tests.as_service(); perform leave_space_db(m, e);
  perform tests.as_user(r); novo := create_space();
  perform tests.as_admin();
  assert (select status from members where space_id = e and user_id = r) = 'archived';
  perform tests.as_user(r);
  assert my_space() = novo.id;
  assert (select body from capsules_list(e)) = 'antiga', 'o espaço anterior devia ler-se';
  select count(*) into n from capsules_list(); assert n = 0;
  perform tests.throws(format('select update_capsule(%L, %L, %L, %L)', c, 't', 'c', tests.hoje16() + 1), 'not_found');
  perform tests.throws(format('select delete_capsule(%L)', c), 'not_found');
  perform tests.as_admin();
  assert (select title || '/' || body from time_capsules where id = c) = 'Do R/antiga', 'mexeu num espaço anterior';
end $$;

-- exportar
do $$
declare r uuid := tests.make_user('r1614@t', 'R'); m uuid := tests.make_user('m1614@t', 'M', 'she');
  e uuid := tests.casal16(r, m); d date := tests.hoje16() + 1;
  da_m uuid := tests.capsula16(m, 'Cápsula da M', 'carta da M', d + 5);
  do_r uuid := tests.capsula16(r, 'Escondida do R', 'carta escondida do R', d); j jsonb;
begin
  perform tests.as_user(m);
  j := export_my_data();
  assert j ?& array['profile', 'diary', 'moments', 'question_answers', 'custom_questions', 'goals', 'countdowns', 'time_capsules'],
    'faltam chaves: ' || j::text;
  assert jsonb_array_length(j -> 'time_capsules') = 1, (j -> 'time_capsules')::text;
  assert (select array_agg(k order by k) from jsonb_object_keys(j #> '{time_capsules,0}') k)
    = array['body', 'created_at', 'id', 'open_on', 'opened_at', 'space_id', 'title'], (j #> '{time_capsules,0}')::text;
  assert j #>> '{time_capsules,0,id}' = da_m::text and j #>> '{time_capsules,0,space_id}' = e::text
    and j #>> '{time_capsules,0,title}' = 'Cápsula da M' and j #>> '{time_capsules,0,body}' = 'carta da M'
    and j #>> '{time_capsules,0,open_on}' = (d + 5)::text and j #>> '{time_capsules,0,opened_at}' is null
    and j #>> '{time_capsules,0,created_at}' is not null, (j #> '{time_capsules,0}')::text;
  -- a que o par me escreveu é dele: não vai na minha cópia, nem depois de pronta
  assert position('scondida' in j::text) = 0, 'exportou o que é do par';
  perform tests.chegou16(do_r, tests.hoje16());
  j := export_my_data();
  assert jsonb_array_length(j -> 'time_capsules') = 1 and position('scondida' in j::text) = 0, 'exportou a do par, já pronta';
  -- sem nada: lista vazia
  perform tests.as_user(tests.make_user('x1614@t', 'X'));
  j := export_my_data();
  assert j -> 'time_capsules' = '[]'::jsonb;
  perform tests.as_admin();
end $$;

-- resumo
do $$
declare r uuid := tests.make_user('r1615@t', 'R'); m uuid := tests.make_user('m1615@t', 'M', 'she');
  e uuid := tests.casal16(r, m); x uuid := tests.make_user('x1615@t', 'X'); y uuid := tests.make_user('y1615@t', 'Y');
  ex uuid := tests.casal16(x, y);
  pronta uuid := tests.capsula16(r, 'Pronta', 'x'); fechada uuid := tests.capsula16(r, 'Fechada', 'x');
  aberta uuid := tests.capsula16(r, 'Aberta', 'x'); da_m uuid := tests.capsula16(m, 'Da M, pronta para o R', 'x');
  alheia uuid := tests.capsula16(x, 'De outro casal', 'x'); s record;
begin
  perform tests.chegou16(pronta, tests.hoje16() - 3); perform tests.chegou16(aberta, tests.hoje16());
  perform tests.chegou16(alheia, tests.hoje16());
  perform tests.as_user(m); perform open_capsule(aberta);
  select * into s from nos_summary();
  assert s.capsules_to_open = 1, 'resumo da M: ' || row_to_json(s)::text;
  assert s.questions_waiting = 0 and s.goals_done = 0 and s.goals_total = 0, row_to_json(s)::text;
  -- as que escrevi não contam para mim
  perform tests.as_user(r);
  assert (select capsules_to_open from nos_summary()) = 0, 'R não tem nada para abrir';
  perform tests.chegou16(da_m, tests.hoje16());
  assert (select capsules_to_open from nos_summary()) = 1;
  perform tests.as_user(y);
  assert (select capsules_to_open from nos_summary()) = 1, 'o outro casal tem a sua';
  -- sem espaço: zeros
  perform tests.as_user(tests.make_user('z1615@t', 'Z'));
  select * into s from nos_summary();
  assert s.capsules_to_open = 0 and s.goals_total = 0 and s.questions_waiting = 0, row_to_json(s)::text;
  perform tests.as_admin();
end $$;

-- resumo_junta_tudo: as perguntas e os objetivos das migrações anteriores continuam no resumo
do $$
declare r uuid := tests.make_user('r1616@t', 'R'); m uuid := tests.make_user('m1616@t', 'M', 'she');
  e uuid := tests.casal16(r, m); c uuid := tests.capsula16(r, 'Pronta', 'x'); q uuid; s record;
begin
  perform tests.chegou16(c, tests.hoje16());
  insert into questions (deck, body) values ('fun', 'Uma pergunta do catálogo?') returning id into q;
  perform tests.as_user(r);
  perform answer_question(q, 'a do R');
  insert into goals (space_id, author_id, title, done_at) values (e, r, 'Feito', now());
  insert into goals (space_id, author_id, title) values (e, r, 'Por fazer');
  perform tests.as_user(m);
  select * into s from nos_summary();
  assert s.questions_waiting = 1 and s.goals_done = 1 and s.goals_total = 2 and s.capsules_to_open = 1, row_to_json(s)::text;
  perform tests.as_admin();
end $$;

-- limpeza_apaga_espaco
do $$
declare r uuid := tests.make_user('r1617@t', 'R'); m uuid := tests.make_user('m1617@t', 'M', 'she');
  e uuid := tests.casal16(r, m); do_r uuid := tests.capsula16(r, 'Do R', 'x'); da_m uuid := tests.capsula16(m, 'Da M', 'x');
  aberta uuid := tests.capsula16(r, 'Aberta', 'x'); j jsonb; n int;
begin
  perform tests.chegou16(aberta, tests.hoje16());
  perform tests.as_user(m); perform open_capsule(aberta);
  -- o segundo a sair já sai de um espaço fechado
  perform tests.as_service(); perform leave_space_db(m, e); perform leave_space_db(r, e);
  perform tests.as_admin();
  select count(*) into n from time_capsules where space_id = e; assert n = 0, 'ficaram cápsulas: ' || n;
  -- e um espaço que ainda tem linhas (contas apagadas à mão não passam por leave_space_db)
  insert into time_capsules (space_id, author_id, recipient_id, title, body, open_on) values (e, r, m, 'ficou', 'ficou', current_date);

  perform tests.as_service(); j := daily_cleanup(); perform tests.as_admin();
  assert (j ->> 'spaces')::int >= 1, j::text;
  select count(*) into n from spaces where id = e; assert n = 0, 'o espaço vazio devia ser apagado';
  select count(*) into n from time_capsules where space_id = e; assert n = 0, 'as cápsulas vão com o espaço';
end $$;

-- servico_so_service_role
do $$
declare r uuid := tests.make_user('r1618@t', 'R'); m uuid := tests.make_user('m1618@t', 'M', 'she');
  e uuid := tests.casal16(r, m); c uuid := tests.capsula16(r, 'Para ti', 'x'); n int;
begin
  perform tests.as_user(r);
  perform tests.throws('select create_capsule_notices(now())', 'permission denied%');
  perform tests.as_service();
  n := create_capsule_notices(now());
  assert n is not null and n >= 0, 'o serviço devia receber a contagem';
  assert pg_typeof(create_capsule_notices(now())) = 'integer'::regtype;
  -- a chave de serviço lê e escreve a tabela
  select count(*) into n from time_capsules where id = c; assert n = 1, 'o serviço devia ler a cápsula: ' || n;
  update time_capsules set ready_notified_at = now() where id = c; get diagnostics n = row_count; assert n = 1;
  delete from time_capsules where id = c; get diagnostics n = row_count; assert n = 1;
  -- as funções da app não são do serviço
  perform tests.throws('select write_capsule(''t'', ''c'', current_date + 1)', 'permission denied%');
  perform tests.throws('select * from capsules_list()', 'permission denied%');
  perform tests.as_admin();
end $$;

-- estrutura: RLS sem políticas, índices, permissões e auxiliar em `private`
do $$
declare f text;
begin
  assert (select relrowsecurity from pg_class where oid = 'public.time_capsules'::regclass), 'time_capsules sem RLS';
  assert (select count(*) from pg_policies where tablename = 'time_capsules') = 0, 'time_capsules não tem políticas';
  assert not has_table_privilege('authenticated', 'public.time_capsules', 'select')
    and not has_table_privilege('authenticated', 'public.time_capsules', 'insert')
    and not has_table_privilege('authenticated', 'public.time_capsules', 'update')
    and not has_table_privilege('authenticated', 'public.time_capsules', 'delete'), 'a app não toca na tabela';
  assert not has_any_column_privilege('authenticated', 'public.time_capsules', 'select, insert, update'), 'nem por coluna';
  assert not has_table_privilege('anon', 'public.time_capsules', 'select'), 'time_capsules aberta a anon';
  assert has_table_privilege('service_role', 'public.time_capsules', 'select, insert, update, delete'), 'service_role';
  assert (select array_agg(indexname::text order by indexname::text) from pg_indexes
          where schemaname = 'public' and tablename = 'time_capsules' and indexname not like '%_pkey')
    = array['time_capsules_author_idx', 'time_capsules_pending_notice_idx', 'time_capsules_recipient_idx', 'time_capsules_space_idx'],
    'índices';
  assert (select indexdef from pg_indexes where indexname = 'time_capsules_pending_notice_idx')
    like '%(open_on) WHERE ((opened_at IS NULL) AND (ready_notified_at IS NULL))', 'índice parcial dos avisos';
  -- sem triggers de espaço fechado: a tabela não tem acesso da app (as funções verificam)
  assert (select count(*) from pg_trigger where tgrelid = 'public.time_capsules'::regclass and not tgisinternal) = 0;
  select string_agg(p.oid::regprocedure::text, ', ') into f
  from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('write_capsule', 'update_capsule', 'delete_capsule', 'capsules_list', 'open_capsule', 'create_capsule_notices')
    and (not p.prosecdef or has_function_privilege('anon', p.oid, 'execute')
         or exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0));
  assert f is null, 'funções das cápsulas sem security definer ou abertas: ' || f;
  assert not has_function_privilege('authenticated', 'create_capsule_notices(timestamptz)', 'execute');
  assert has_function_privilege('service_role', 'create_capsule_notices(timestamptz)', 'execute');
  assert has_function_privilege('authenticated', 'private.today_of(uuid)', 'execute')
    and not has_function_privilege('anon', 'private.today_of(uuid)', 'execute');
  -- os tipos de aviso antigos continuam aceites, e os novos também
  assert (select pg_get_constraintdef(oid) from pg_constraint where conname = 'notifications_kind_check')
    like '%partner_wrote%revealed%reminder%partner_answered%answers_revealed%capsule_ready%capsule_opened%', 'tipos de aviso';
end $$;
