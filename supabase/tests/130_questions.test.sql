-- Perguntas às cegas: catálogo, perguntas nossas, respostas escondidas, avisos, sair e limpeza.

create function tests.casal13(p_r uuid, p_m uuid) returns uuid language plpgsql as $$
declare e spaces;
begin
  perform tests.as_user(p_r); e := create_space();
  perform tests.as_user(p_m); perform tests.join_space_code(e.code);
  perform tests.as_admin();
  return e.id;
end $$;

-- Uma pergunta global nova (como o painel do Supabase faria), para cada teste ter as suas.
create function tests.global13(p_deck text, p_body text, p_publish_on date default null, p_active boolean default true)
returns uuid language plpgsql security definer set search_path = public as $$
declare q uuid;
begin
  insert into questions (deck, body, publish_on, active) values (p_deck, p_body, p_publish_on, p_active)
  returning id into q;
  return q;
end $$;

-- Uma pergunta nossa, criada pelo caminho da app (insert direto, com RLS), como a conta `p_user`.
create function tests.nossa13(p_user uuid, p_space uuid, p_body text) returns uuid language plpgsql as $$
declare q uuid;
begin
  perform tests.as_user(p_user);
  insert into questions (deck, body, space_id, author_id) values ('custom', p_body, p_space, p_user)
  returning id into q;
  perform tests.as_admin();
  return q;
end $$;

create function tests.amanha_utc13() returns date language sql as
$$ select (now() at time zone 'utc')::date + 1 $$;

-- As três do enunciado: duas globais `fun` e uma `daily` de hoje.
insert into questions (id, deck, body, position, publish_on) values
  ('00000000-0000-4000-8000-000000000131', 'fun', 'Qual foi a coisa mais tonta que já fizemos?', 1, null),
  ('00000000-0000-4000-8000-000000000132', 'fun', 'Que música nos põe logo a dançar?', 2, null),
  ('00000000-0000-4000-8000-000000000133', 'daily', 'O que te fez sorrir hoje?', 0, (now() at time zone 'utc')::date);

-- cliente_nao_le_respostas
do $$
declare r uuid := tests.make_user('r130@t', 'R'); m uuid := tests.make_user('m130@t', 'M', 'she');
  e uuid := tests.casal13(r, m); q uuid := '00000000-0000-4000-8000-000000000131';
begin
  perform tests.as_user(m); perform answer_question(q, 'segredo');
  perform tests.as_user(r);
  perform tests.throws('select * from question_answers', 'permission denied%');
  perform tests.throws(format('insert into question_answers (space_id, question_id, author_id, body) values (%L, %L, %L, %L)',
    e, q, r, 'x'), 'permission denied%');
  perform tests.throws('update question_answers set body = ''x''', 'permission denied%');
  perform tests.throws('delete from question_answers', 'permission denied%');
  perform tests.as_admin();
  set role anon;
  perform tests.throws('select 1 from question_answers limit 1', 'permission denied%');
  perform tests.throws('select 1 from questions limit 1', 'permission denied%');
  perform tests.throws(format('select answer_question(%L, %L)', q, 'x'), 'permission denied%');
  perform tests.throws('select * from question_answers_list()', 'permission denied%');
  perform tests.throws('select * from nos_summary()', 'permission denied%');
  perform tests.as_admin();
end $$;

-- as_cegas
do $$
declare r uuid := tests.make_user('r131@t', 'R'); m uuid := tests.make_user('m131@t', 'M', 'she');
  e uuid := tests.casal13(r, m); q uuid := '00000000-0000-4000-8000-000000000131'; x record; n int;
begin
  perform tests.as_user(m); perform answer_question(q, '  segredo  ');
  perform tests.as_user(r);
  select count(*) into n from question_answers_list(); assert n = 1, 'esperava 1 linha, deu ' || n;
  select * into x from question_answers_list();
  assert x.question_id = q and x.deck = 'fun' and x.question_active, 'pergunta errada: ' || row_to_json(x)::text;
  assert x.question_body = 'Qual foi a coisa mais tonta que já fizemos?';
  assert x.partner_answered, 'devia dizer que o par respondeu';
  assert x.partner_answer is null, 'a resposta do par saiu antes de eu responder';
  assert x.partner_updated_at is null, 'a hora da resposta do par saiu antes de eu responder';
  assert x.my_answer is null and x.my_updated_at is null;

  perform answer_question(q, 'a minha');
  select * into x from question_answers_list();
  assert x.my_answer = 'a minha' and x.my_updated_at is not null;
  assert x.partner_answer = 'segredo', 'depois de responder devia ver a do par (sem espaços à volta)';
  assert x.partner_updated_at is not null;

  -- a M vê o mesmo, ao contrário
  perform tests.as_user(m);
  select * into x from question_answers_list();
  assert x.my_answer = 'segredo' and x.partner_answered and x.partner_answer = 'a minha';
  perform tests.as_admin();
end $$;

-- resumo_nao_revela
do $$
declare r uuid := tests.make_user('r132@t', 'R'); m uuid := tests.make_user('m132@t', 'M', 'she');
  e uuid := tests.casal13(r, m); q uuid := '00000000-0000-4000-8000-000000000131';
  q2 uuid := '00000000-0000-4000-8000-000000000132'; s record; x record; n int := 0;
begin
  perform tests.as_user(m); perform answer_question(q, 'segredo');
  perform tests.as_user(r);
  select * into s from nos_summary();
  assert s.questions_waiting = 1, 'questions_waiting: ' || s.questions_waiting;
  assert s.goals_done = 0 and s.goals_total = 0 and s.capsules_to_open = 0, row_to_json(s)::text;
  for x in select * from question_answers_list() loop
    n := n + 1;
    assert not (row_to_json(x)::text like '%segredo%'), 'a lista revelou a resposta';
  end loop;
  assert n = 1, 'a lista devia ter a pergunta à espera';
  assert not (row_to_json(s)::text like '%segredo%');

  -- quem respondeu não tem nada à espera; depois de eu responder também não
  perform tests.as_user(m);
  assert (select questions_waiting from nos_summary()) = 0, 'M não tem nada à espera';
  perform tests.as_user(r); perform answer_question(q, 'a minha');
  assert (select questions_waiting from nos_summary()) = 0, 'respondida já não espera';
  -- uma pergunta que deixou de se poder responder não conta
  perform tests.as_user(m); perform answer_question(q2, 'outra');
  perform tests.as_user(r);
  assert (select questions_waiting from nos_summary()) = 1;
  perform tests.as_admin();
  update questions set active = false where id = q2;
  perform tests.as_user(r);
  assert (select questions_waiting from nos_summary()) = 0, 'pergunta desativada não fica à espera';
  perform tests.as_admin();
  update questions set active = true where id = q2;

  -- sem espaço: uma linha de zeros
  perform tests.as_user(tests.make_user('x132@t', 'X'));
  select * into s from nos_summary();
  assert s.questions_waiting = 0 and s.goals_done = 0 and s.goals_total = 0 and s.capsules_to_open = 0;
  perform tests.as_admin();
end $$;

-- avisos
do $$
declare r uuid := tests.make_user('r133@t', 'Rui'); m uuid := tests.make_user('m133@t', 'Mia', 'she');
  e uuid := tests.casal13(r, m); q uuid := '00000000-0000-4000-8000-000000000131'; a notifications; n int;
begin
  perform tests.as_user(m); perform answer_question(q, 'segredo');
  perform tests.as_admin();
  select count(*) into n from notifications where recipient_id in (r, m);
  assert n = 1, 'esperava 1 aviso, deu ' || n;
  select * into a from notifications where recipient_id = r;
  assert a.kind = 'partner_answered', a.kind;
  assert a.data ?& array['author_name', 'author_pronoun', 'question_id'], a.data::text;
  assert a.data = jsonb_build_object('author_name', 'Mia', 'author_pronoun', 'she', 'question_id', q), a.data::text;
  assert not (a.data::text like '%segredo%') and not (a.data::text like '%tonta%'), 'o aviso leva texto';
  assert a.subject_id = m, 'o aviso devia apontar para quem respondeu';

  perform tests.as_user(r); perform answer_question(q, 'a do Rui');
  perform tests.as_admin();
  select count(*) into n from notifications where recipient_id in (r, m);
  assert n = 2, 'esperava 2 avisos, deu ' || n;
  select * into a from notifications where recipient_id = m;
  assert a.kind = 'answers_revealed', a.kind;
  assert a.data = jsonb_build_object('author_name', 'Rui', 'author_pronoun', 'he', 'question_id', q), a.data::text;
  assert a.subject_id = r;

  -- editar não avisa (nem um nem outro)
  perform tests.as_user(r); perform answer_question(q, 'a do Rui, corrigida');
  perform tests.as_user(m); perform answer_question(q, 'segredo novo');
  perform tests.as_admin();
  select count(*) into n from notifications where recipient_id in (r, m);
  assert n = 2, 'editar criou avisos: ' || n;
  assert (select body from question_answers where space_id = e and author_id = r) = 'a do Rui, corrigida';
end $$;

-- sem_par_nao_avisa (espaço ainda só com uma pessoa)
do $$
declare r uuid := tests.make_user('r134@t', 'R'); e spaces; n int;
begin
  perform tests.as_user(r); e := create_space();
  perform answer_question('00000000-0000-4000-8000-000000000131', 'sozinho');
  assert (select my_answer from question_answers_list()) = 'sozinho';
  perform tests.as_admin();
  select count(*) into n from notifications where kind in ('partner_answered', 'answers_revealed') and subject_id = r;
  assert n = 0, 'avisou sem haver par';
end $$;

-- segundo_a_responder_revela
do $$
declare r uuid := tests.make_user('r135@t', 'R'); m uuid := tests.make_user('m135@t', 'M', 'she');
  e uuid := tests.casal13(r, m); q uuid := tests.global13('deep', 'Pergunta nova para os dois'); n int;
begin
  perform tests.as_user(m); perform answer_question(q, 'da M');
  perform tests.as_user(r); perform answer_question(q, 'do R');
  perform tests.as_admin();
  select count(*) into n from notifications where recipient_id in (r, m);
  assert n = 2, 'cada um recebe exatamente um aviso: ' || n;
  select count(*) into n from notifications where recipient_id = r and kind = 'partner_answered';
  assert n = 1, 'R devia ter 1 partner_answered';
  select count(*) into n from notifications where recipient_id = m and kind = 'answers_revealed';
  assert n = 1, 'M devia ter 1 answers_revealed';
  select count(*) into n from notifications where kind = 'partner_answered' and recipient_id = m;
  assert n = 0, 'o segundo a responder nunca gera partner_answered';
end $$;

-- publicacao_ate_amanha_utc
do $$
declare r uuid := tests.make_user('r136@t', 'R'); m uuid := tests.make_user('m136@t', 'M', 'she');
  e uuid := tests.casal13(r, m);
  hoje uuid := '00000000-0000-4000-8000-000000000133';
  amanha uuid := tests.global13('daily', 'A de amanhã', tests.amanha_utc13());
  depois uuid := tests.global13('daily', 'A de depois de amanhã', tests.amanha_utc13() + 1); n int;
begin
  perform tests.as_user(r);
  select count(*) into n from questions where id in (hoje, amanha); assert n = 2, 'hoje e amanhã deviam ver-se';
  select count(*) into n from questions where id = depois; assert n = 0, 'depois de amanhã não se devia ver';
  perform answer_question(hoje, 'hoje');
  perform answer_question(amanha, 'amanhã');
  perform tests.throws(format('select answer_question(%L, %L)', depois, 'cedo demais'), 'question_not_found');
  select count(*) into n from question_answers_list(); assert n = 2;
  perform tests.as_admin();
end $$;

-- pergunta_invisivel
do $$
declare r uuid := tests.make_user('r137@t', 'R'); m uuid := tests.make_user('m137@t', 'M', 'she');
  e uuid := tests.casal13(r, m); x uuid := tests.make_user('x137@t', 'X'); ex spaces;
  inativa uuid := tests.global13('fun', 'Desativada', null, false); alheia uuid; n int;
begin
  perform tests.as_user(x); ex := create_space(); perform tests.as_admin();
  alheia := tests.nossa13(x, ex.id, 'Só do X');
  perform tests.as_user(r);
  select count(*) into n from questions where id in (inativa, alheia); assert n = 0, 'viu perguntas que não devia';
  perform tests.throws(format('select answer_question(%L, %L)', inativa, 'x'), 'question_not_found');
  perform tests.throws(format('select answer_question(%L, %L)', alheia, 'x'), 'question_not_found');
  perform tests.throws(format('select answer_question(%L, %L)', gen_random_uuid(), 'x'), 'question_not_found');
  perform tests.throws('select answer_question(null, ''x'')', 'question_not_found');
  -- o dono responde à sua
  perform tests.as_user(x); perform answer_question(alheia, 'do X');
  -- sem espaço não se responde
  perform tests.as_user(tests.make_user('y137@t', 'Y'));
  perform tests.throws(format('select answer_question(%L, %L)', '00000000-0000-4000-8000-000000000131', 'x'), 'no_space');
  perform tests.as_admin();
end $$;

-- limites
do $$
declare r uuid := tests.make_user('r138@t', 'R'); m uuid := tests.make_user('m138@t', 'M', 'she');
  e uuid := tests.casal13(r, m); q uuid := '00000000-0000-4000-8000-000000000131';
begin
  perform tests.as_user(r);
  perform tests.throws(format('select answer_question(%L, %L)', q, '   '), 'empty_text');
  perform tests.throws(format('select answer_question(%L, null)', q), 'empty_text');
  perform tests.throws(format('select answer_question(%L, %L)', q, repeat('a', 1001)), 'text_too_long');
  perform answer_question(q, repeat('a', 1000));
  perform answer_question(q, '  ' || repeat('b', 1000) || '  '); -- o limite conta depois de aparar
  assert (select char_length(my_answer) from question_answers_list()) = 1000;
  perform tests.as_admin();
  -- a regra da tabela continua lá para quem escreve com a chave de serviço
  perform tests.throws(format('insert into question_answers (space_id, question_id, author_id, body) values (%L, %L, %L, %L)',
    e, q, m, repeat('a', 1001)), '%check constraint%');
  perform tests.throws($q$insert into questions (deck, body) values ('fun', repeat('a', 301))$q$, '%check constraint%');
  perform tests.throws($q$insert into questions (deck, body) values ('outro', 'x')$q$, '%check constraint%');
  perform tests.throws(format('insert into questions (deck, body, space_id) values (%L, %L, %L)', 'fun', 'x', e), '%check constraint%');
  perform tests.throws($q$insert into questions (deck, body) values ('custom', 'x')$q$, '%check constraint%');
  perform tests.throws(format('insert into questions (deck, body, space_id, publish_on) values (%L, %L, %L, current_date)', 'custom', 'x', e),
    '%check constraint%');
end $$;

-- nossas
do $$
declare r uuid := tests.make_user('r139@t', 'R'); m uuid := tests.make_user('m139@t', 'M', 'she');
  e uuid := tests.casal13(r, m); x uuid := tests.make_user('x139@t', 'X'); ex spaces; q uuid; qa uuid; n int;
begin
  perform tests.as_user(x); ex := create_space(); perform tests.as_admin();
  q := tests.nossa13(r, e, repeat('p', 200));
  perform tests.as_user(r);
  perform tests.throws(format('insert into questions (deck, body, space_id, author_id) values (%L, %L, %L, %L)',
    'custom', repeat('p', 201), e, r), '%check constraint%');
  perform tests.throws(format('insert into questions (deck, body, space_id, author_id) values (%L, %L, %L, %L)',
    'custom', '   ', e, r), '%check constraint%');
  -- não se cria em nome do par nem no espaço de outros
  perform tests.throws(format('insert into questions (deck, body, space_id, author_id) values (%L, %L, %L, %L)',
    'custom', 'em nome da M', e, m), '%row-level security%');
  perform tests.throws(format('insert into questions (deck, body, space_id, author_id) values (%L, %L, %L, %L)',
    'custom', 'no espaço do X', ex.id, r), '%row-level security%');
  -- as colunas do painel não são do cliente
  perform tests.throws(format('insert into questions (deck, body, space_id, author_id, position) values (%L, %L, %L, %L, 9)',
    'custom', 'com posição', e, r), 'permission denied%');

  -- o texto guarda-se aparado, e o limite conta depois de aparar
  insert into questions (deck, body, space_id, author_id) values ('custom', '  Olá  ', e, r) returning id into qa;
  assert (select body from questions where id = qa) = 'Olá', 'a pergunta nossa devia ficar aparada';
  insert into questions (deck, body, space_id, author_id)
    values ('custom', '  ' || repeat('p', 200) || '  ', e, r) returning id into qa;
  assert (select char_length(body) from questions where id = qa) = 200, 'o limite devia contar depois de aparar';
  perform tests.as_admin();
  -- no painel também: uma global colada com espaços fica aparada, ao criar e ao corrigir
  qa := tests.global13('fun', '  Com espaços?  ');
  assert (select body from questions where id = qa) = 'Com espaços?';
  update questions set body = ' Corrigida? ' where id = qa;
  assert (select body from questions where id = qa) = 'Corrigida?';

  perform tests.as_user(m);
  select count(*) into n from questions where id = q; assert n = 1, 'M devia ver a pergunta nossa';
  perform tests.as_user(x);
  select count(*) into n from questions where deck = 'custom'; assert n = 0, 'X viu perguntas de outro casal';

  perform tests.as_user(m);
  delete from questions where id = q; get diagnostics n = row_count;
  assert n = 0, 'M apagou a pergunta do R';
  perform answer_question(q, 'resposta da M');
  perform tests.as_user(r);
  delete from questions where id = q; get diagnostics n = row_count;
  assert n = 0, 'R apagou uma pergunta já respondida';
  select count(*) into n from questions where id = q; assert n = 1;

  perform tests.as_admin();
  delete from question_answers where question_id = q;
  perform tests.as_user(r);
  delete from questions where id = q; get diagnostics n = row_count;
  assert n = 1, 'sem respostas, R devia apagar a sua';
  perform tests.as_admin();
end $$;

-- globais_so_no_painel
do $$
declare r uuid := tests.make_user('r1310@t', 'R'); m uuid := tests.make_user('m1310@t', 'M', 'she');
  e uuid := tests.casal13(r, m); q uuid := '00000000-0000-4000-8000-000000000131'; n int;
begin
  perform tests.as_user(r);
  perform tests.throws($q$insert into questions (deck, body) values ('fun', 'minha global')$q$, '%row-level security%');
  perform tests.throws(format('insert into questions (deck, body, author_id) values (%L, %L, %L)', 'fun', 'minha global', r),
    '%row-level security%');
  perform tests.throws($q$update questions set body = 'mudada'$q$, 'permission denied%');
  perform tests.throws($q$update questions set active = false$q$, 'permission denied%');
  delete from questions where id = q; get diagnostics n = row_count;
  assert n = 0, 'apagou uma pergunta global';
  select count(*) into n from questions where deck = 'fun'; assert n >= 2, 'devia ler as globais';
  perform tests.as_admin();
end $$;

-- espaco_fechado
do $$
declare r uuid := tests.make_user('r1311@t', 'R'); m uuid := tests.make_user('m1311@t', 'M', 'she');
  e uuid := tests.casal13(r, m); q uuid := '00000000-0000-4000-8000-000000000131';
begin
  perform tests.as_service(); perform leave_space_db(m, e);
  perform tests.as_user(r);
  perform tests.throws(format('select answer_question(%L, %L)', q, 'tarde'), 'space_closed');
  perform tests.throws(format('insert into questions (deck, body, space_id, author_id) values (%L, %L, %L, %L)',
    'custom', 'tarde', e, r), 'space_closed');
  perform tests.as_admin();
end $$;

-- sair_apaga_o_meu
do $$
declare r uuid := tests.make_user('r1312@t', 'Rui'); m uuid := tests.make_user('m1312@t', 'Mia', 'she');
  e uuid := tests.casal13(r, m); q uuid := '00000000-0000-4000-8000-000000000131';
  q2 uuid := '00000000-0000-4000-8000-000000000132'; sem uuid; com uuid; x record; n int; a notifications;
begin
  -- revelada: M primeiro (aviso partner_answered para R, que fica enviado), depois R
  perform tests.as_user(m); perform answer_question(q, 'da Mia');
  perform tests.as_admin();
  update notifications set sent_at = now() where recipient_id = r;
  perform tests.as_user(r); perform answer_question(q, 'do Rui');
  perform tests.as_admin();
  sem := tests.nossa13(m, e, 'Nossa, sem respostas');
  com := tests.nossa13(m, e, 'Nossa, com resposta do Rui');
  perform tests.as_user(r); perform answer_question(com, 'do Rui à nossa');
  -- pendentes para R: answers_revealed (M responde à nossa) e partner_answered (M responde a outra)
  perform tests.as_user(m); perform answer_question(com, 'da Mia à nossa'); perform answer_question(q2, 'outra da Mia');
  perform tests.as_admin();
  select count(*) into n from notifications
    where recipient_id = r and sent_at is null and kind in ('partner_answered', 'answers_revealed');
  assert n = 2, 'faltam avisos pendentes antes de sair: ' || n;

  perform tests.as_service(); perform leave_space_db(m, e); perform tests.as_admin();

  select count(*) into n from question_answers where space_id = e and author_id = m;
  assert n = 0, 'as respostas de quem saiu ficaram';
  select count(*) into n from questions where id = sem; assert n = 0, 'a pergunta nossa sem respostas ficou';
  select count(*) into n from questions where id = com and author_id is null;
  assert n = 1, 'a pergunta nossa com resposta do par devia ficar, sem autor';
  select count(*) into n from notifications
    where recipient_id = r and sent_at is null and kind in ('partner_answered', 'answers_revealed');
  assert n = 0, 'ficaram avisos pendentes de quem saiu: ' || n;
  select * into a from notifications where recipient_id = r and sent_at is not null and kind = 'partner_answered';
  assert found, 'o aviso enviado devia continuar';
  assert not (a.data ? 'author_name') and not (a.data ? 'author_pronoun') and a.subject_id is null,
    'o aviso enviado ainda tem o nome: ' || a.data::text;
  assert a.data ? 'question_id';

  -- R fica só com o que é dele
  perform tests.as_user(r);
  select count(*) into n from question_answers_list(); assert n = 2, 'R devia ter as suas 2 respostas, tem ' || n;
  for x in select * from question_answers_list() loop
    assert x.my_answer is not null and not x.partner_answered and x.partner_answer is null and x.partner_updated_at is null,
      'ficou algo do par: ' || row_to_json(x)::text;
    assert not (row_to_json(x)::text like '%Mia%');
  end loop;
  assert (select my_answer from question_answers_list() where question_id = q) = 'do Rui';
  assert (select question_body from question_answers_list() where question_id = com) = 'Nossa, com resposta do Rui';
  perform tests.as_admin();
end $$;

-- anterior_so_leitura
do $$
declare r uuid := tests.make_user('r1313@t', 'R'); m uuid := tests.make_user('m1313@t', 'M', 'she');
  e uuid := tests.casal13(r, m); x uuid := tests.make_user('x1313@t', 'X');
  q uuid := '00000000-0000-4000-8000-000000000131'; novo spaces; n int;
begin
  perform tests.as_user(r); perform answer_question(q, 'do R');
  perform tests.as_service(); perform leave_space_db(m, e);
  perform tests.as_user(r);
  assert (select my_answer from question_answers_list(p_space => e)) = 'do R', 'espaço fechado devia ler-se';
  -- R começa um espaço novo: o anterior fica arquivado e continua a ler-se pelo id
  novo := create_space();
  assert novo.id <> e;
  select count(*) into n from question_answers_list(); assert n = 0, 'o espaço novo começa vazio';
  assert (select my_answer from question_answers_list(p_space => e)) = 'do R', 'espaço anterior devia ler-se';
  perform tests.as_user(x);
  perform tests.throws(format('select * from question_answers_list(p_space => %L)', e), 'no_space');
  perform tests.throws('select * from question_answers_list()', 'no_space');
  -- quem saiu também já não lê
  perform tests.as_user(m);
  perform tests.throws(format('select * from question_answers_list(p_space => %L)', e), 'no_space');
  perform tests.as_admin();
end $$;

-- exportar
do $$
declare r uuid := tests.make_user('r1314@t', 'R'); m uuid := tests.make_user('m1314@t', 'M', 'she');
  e uuid := tests.casal13(r, m); q uuid := '00000000-0000-4000-8000-000000000131'; da_m uuid; do_r uuid; j jsonb;
begin
  da_m := tests.nossa13(m, e, 'Pergunta criada pela M');
  do_r := tests.nossa13(r, e, 'Pergunta criada pelo R');
  perform tests.as_user(m); perform answer_question(q, 'global da M'); perform answer_question(do_r, 'nossa da M');
  perform tests.as_user(r); perform answer_question(q, 'resposta escondida do R'); perform answer_question(da_m, 'outra escondida do R');
  perform tests.as_user(m);
  j := export_my_data();
  assert j ?& array['profile', 'diary', 'moments', 'question_answers', 'custom_questions'], 'faltam chaves: ' || j::text;
  assert jsonb_array_length(j -> 'question_answers') = 2, (j -> 'question_answers')::text;
  assert (select bool_and(x ?& array['question_id', 'deck', 'question', 'body', 'created_at', 'updated_at'])
          from jsonb_array_elements(j -> 'question_answers') x), 'chaves das respostas: ' || (j -> 'question_answers')::text;
  assert exists (select 1 from jsonb_array_elements(j -> 'question_answers') x
                 where x ->> 'question_id' = q::text and x ->> 'deck' = 'fun'
                   and x ->> 'question' = 'Qual foi a coisa mais tonta que já fizemos?' and x ->> 'body' = 'global da M');
  assert exists (select 1 from jsonb_array_elements(j -> 'question_answers') x
                 where x ->> 'deck' = 'custom' and x ->> 'question' = 'Pergunta criada pelo R' and x ->> 'body' = 'nossa da M');
  assert jsonb_array_length(j -> 'custom_questions') = 1, (j -> 'custom_questions')::text;
  assert j #> '{custom_questions,0}' ?& array['id', 'space_id', 'body', 'created_at'];
  assert j #>> '{custom_questions,0,id}' = da_m::text and j #>> '{custom_questions,0,body}' = 'Pergunta criada pela M'
    and j #>> '{custom_questions,0,space_id}' = e::text;
  assert position('escondida do R' in j::text) = 0, 'exportou respostas do par';
  -- sem respostas nem perguntas: listas vazias
  perform tests.as_user(tests.make_user('x1314@t', 'X'));
  j := export_my_data();
  assert j -> 'question_answers' = '[]'::jsonb and j -> 'custom_questions' = '[]'::jsonb;
  perform tests.as_admin();
end $$;

-- limpeza_apaga_espaco_com_respostas
do $$
declare r uuid := tests.make_user('r1315@t', 'R'); m uuid := tests.make_user('m1315@t', 'M', 'she');
  e uuid := tests.casal13(r, m); q uuid := '00000000-0000-4000-8000-000000000131'; da_m uuid; do_r uuid; j jsonb; n int;
begin
  da_m := tests.nossa13(m, e, 'Da M');
  do_r := tests.nossa13(r, e, 'Do R');
  perform tests.as_user(m); perform answer_question(q, 'm'); perform answer_question(da_m, 'm'); perform answer_question(do_r, 'm');
  perform tests.as_user(r); perform answer_question(q, 'r'); perform answer_question(da_m, 'r'); perform answer_question(do_r, 'r');
  -- o segundo a sair já sai de um espaço fechado
  perform tests.as_service(); perform leave_space_db(m, e); perform leave_space_db(r, e);
  perform tests.as_admin();
  select count(*) into n from question_answers where space_id = e; assert n = 0, 'ficaram respostas: ' || n;
  select count(*) into n from questions where id = do_r; assert n = 0, 'a do R (sem respostas no fim) devia sair com ele';
  select count(*) into n from questions where id = da_m and author_id is null; assert n = 1, 'a da M fica sem autor até à limpeza';
  -- e um espaço que ainda tem respostas (contas apagadas à mão não passam por leave_space_db)
  insert into question_answers (space_id, question_id, author_id, body) values (e, da_m, r, 'ficou'), (e, q, r, 'ficou');

  perform tests.as_service(); j := daily_cleanup(); perform tests.as_admin();
  assert (j ->> 'spaces')::int >= 1, j::text;
  select count(*) into n from spaces where id = e; assert n = 0, 'o espaço vazio devia ser apagado';
  select count(*) into n from question_answers where space_id = e; assert n = 0;
  select count(*) into n from questions where space_id = e; assert n = 0, 'as perguntas nossas vão com o espaço';
  select count(*) into n from questions where id = q; assert n = 1, 'a global fica';
end $$;

-- apagar_conta: as minhas respostas vão comigo; as perguntas nossas com respostas ficam sem autor
do $$
declare r uuid := tests.make_user('r1316@t', 'R'); m uuid := tests.make_user('m1316@t', 'M', 'she');
  e uuid := tests.casal13(r, m); da_m uuid; n int;
begin
  da_m := tests.nossa13(m, e, 'Da M');
  perform tests.as_user(m); perform answer_question(da_m, 'm');
  perform tests.as_user(r); perform answer_question(da_m, 'r');
  perform tests.as_service(); perform leave_space_db(m, e); perform tests.as_admin();
  update questions set author_id = m where id = da_m; -- como se a conta fosse apagada sem sair primeiro
  delete from auth.users where id = m;
  select count(*) into n from questions where id = da_m and author_id is null; assert n = 1, 'set null num espaço fechado';
  select count(*) into n from question_answers where space_id = e and author_id = r; assert n = 1;
  -- uma pergunta com respostas não se apaga, nem no painel
  perform tests.throws(format('delete from questions where id = %L', da_m), '%foreign key constraint%');
end $$;

-- servico_le
do $$
declare r uuid := tests.make_user('r1317@t', 'R'); m uuid := tests.make_user('m1317@t', 'M', 'she');
  e uuid := tests.casal13(r, m); q uuid := '00000000-0000-4000-8000-000000000131'; n int;
begin
  perform tests.as_user(r); perform answer_question(q, 'para o serviço contar');
  perform tests.as_service();
  select count(*) into n from question_answers where space_id = e;
  assert n = 1, 'o serviço devia ler a resposta: ' || n;
  select count(*) into n from questions where deck = 'fun';
  assert n >= 2, 'o serviço devia ler as perguntas';
  -- as funções da app não são do serviço
  perform tests.throws(format('select answer_question(%L, %L)', q, 'x'), 'permission denied%');
  perform tests.as_admin();
end $$;

-- auxiliares das regras: fora da API (esquema private), sem execute para anon
do $$
declare f text;
begin
  select string_agg(p.oid::regprocedure::text, ', ') into f
  from pg_proc p where p.pronamespace = 'private'::regnamespace and has_function_privilege('anon', p.oid, 'execute');
  assert f is null, 'funções de private abertas a anon: ' || f;
  assert (select bool_and(p.prosecdef) from pg_proc p where p.pronamespace = 'private'::regnamespace
          and p.proname in ('question_visible', 'question_has_answers')), 'auxiliares das respostas sem security definer';
  assert not (select p.prosecdef from pg_proc p where p.pronamespace = 'private'::regnamespace
              and p.proname = 'reject_closed_space'), 'reject_closed_space tem de ver o papel de quem escreve';
  assert (select count(*) from pg_policies where tablename = 'questions') = 3, 'questions tem 3 políticas';
  assert (select relrowsecurity from pg_class where oid = 'public.questions'::regclass);
  assert (select relrowsecurity from pg_class where oid = 'public.question_answers'::regclass);
  assert (select count(*) from pg_policies where tablename = 'question_answers') = 0, 'question_answers não tem políticas';
end $$;
