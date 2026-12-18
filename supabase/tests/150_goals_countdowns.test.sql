-- Objetivos e contagens: os dois veem e editam, só quem criou apaga, "cumprido por" não se forja,
-- sair, exportar, resumo de Nós e limpeza.

create function tests.casal15(p_r uuid, p_m uuid) returns uuid language plpgsql as $$
declare e spaces;
begin
  perform tests.as_user(p_r); e := create_space();
  perform tests.as_user(p_m); perform tests.join_space_code(e.code);
  perform tests.as_admin();
  return e.id;
end $$;

-- Um objetivo criado pelo caminho da app (insert direto, com RLS), como a conta `p_user`.
create function tests.objetivo15(p_user uuid, p_space uuid, p_title text) returns uuid language plpgsql as $$
declare g uuid;
begin
  perform tests.as_user(p_user);
  insert into goals (space_id, author_id, title) values (p_space, p_user, p_title) returning id into g;
  perform tests.as_admin();
  return g;
end $$;

create function tests.contagem15(p_user uuid, p_space uuid, p_title text, p_day date) returns uuid language plpgsql as $$
declare c uuid;
begin
  perform tests.as_user(p_user);
  insert into countdowns (space_id, author_id, title, day) values (p_space, p_user, p_title, p_day) returning id into c;
  perform tests.as_admin();
  return c;
end $$;

-- par_ve_e_edita
do $$
declare r uuid := tests.make_user('r150@t', 'R'); m uuid := tests.make_user('m150@t', 'M', 'she');
  e uuid := tests.casal15(r, m); g uuid; c uuid; g2 uuid; c2 uuid; x goals; y countdowns; n int;
  antes timestamptz := now() - interval '1 hour';
begin
  perform tests.as_user(r);
  -- (criados "há uma hora", para se ver `updated_at` a andar: dentro de um teste `now()` não muda)
  insert into goals (space_id, author_id, title, category, note, target_date, updated_at)
    values (e, r, 'Ir aos Açores', 'travel', 'Em maio, com calma', '2027-05-01', antes) returning id into g;
  insert into countdowns (space_id, author_id, title, day, emoji, yearly, updated_at)
    values (e, r, 'Aniversário', '2027-03-14', '🎂', true, antes) returning id into c;
  select * into x from goals where id = g;
  assert x.category = 'travel' and x.note = 'Em maio, com calma' and x.target_date = '2027-05-01'
    and x.done_at is null and x.done_by is null, row_to_json(x)::text;
  -- por omissão: categoria 'other', contagem não anual
  perform tests.as_admin();
  g2 := tests.objetivo15(r, e, 'Sem categoria');
  c2 := tests.contagem15(r, e, 'Uma vez', '2027-01-01');
  assert (select category from goals where id = g2) = 'other', 'categoria por omissão';
  assert not (select yearly from countdowns where id = c2), 'contagem não anual por omissão';

  perform tests.as_user(m);
  select count(*) into n from goals where space_id = e; assert n = 2, 'M devia ver os objetivos do R: ' || n;
  select count(*) into n from countdowns where space_id = e; assert n = 2, 'M devia ver as contagens do R: ' || n;
  update goals set title = 'Ir aos Açores os dois', category = 'dates', note = null, target_date = '2027-06-01' where id = g;
  get diagnostics n = row_count; assert n = 1, 'M devia editar o objetivo do R';
  update countdowns set title = 'Aniversário dela', day = '2027-03-15', emoji = '🎉', yearly = false where id = c;
  get diagnostics n = row_count; assert n = 1, 'M devia editar a contagem do R';

  perform tests.as_user(r);
  select * into x from goals where id = g;
  assert x.title = 'Ir aos Açores os dois' and x.category = 'dates' and x.note is null and x.target_date = '2027-06-01';
  assert x.author_id = r, 'editar não muda quem criou';
  assert x.updated_at = now(), 'updated_at devia acompanhar a alteração';
  select * into y from countdowns where id = c;
  assert y.title = 'Aniversário dela' and y.day = '2027-03-15' and y.emoji = '🎉' and not y.yearly;
  assert y.author_id = r and y.updated_at = now(), 'updated_at da contagem devia acompanhar a alteração';

  -- o que não é editável não se muda: quem criou, o espaço, as datas do registo
  perform tests.throws(format('update goals set author_id = %L where id = %L', m, g), 'permission denied%');
  perform tests.throws(format('update goals set space_id = %L where id = %L', e, g), 'permission denied%');
  perform tests.throws(format('update goals set created_at = now() where id = %L', g), 'permission denied%');
  perform tests.throws(format('update countdowns set author_id = %L where id = %L', m, c), 'permission denied%');
  perform tests.throws(format('update countdowns set space_id = %L where id = %L', e, c), 'permission denied%');

  -- não se cria em nome do par
  perform tests.throws(format('insert into goals (space_id, author_id, title) values (%L, %L, %L)', e, m, 'em nome da M'),
    '%row-level security%');
  perform tests.throws(format('insert into countdowns (space_id, author_id, title, day) values (%L, %L, %L, current_date)',
    e, m, 'em nome da M'), '%row-level security%');
  perform tests.as_admin();
end $$;

-- par_nao_apaga
do $$
declare r uuid := tests.make_user('r151@t', 'R'); m uuid := tests.make_user('m151@t', 'M', 'she');
  e uuid := tests.casal15(r, m); g uuid := tests.objetivo15(r, e, 'Do R');
  c uuid := tests.contagem15(r, e, 'Do R', '2027-02-01'); n int;
begin
  perform tests.as_user(m);
  delete from goals where id = g; get diagnostics n = row_count;
  assert n = 0, 'M apagou o objetivo do R';
  delete from countdowns where id = c; get diagnostics n = row_count;
  assert n = 0, 'M apagou a contagem do R';
  perform tests.as_user(r);
  delete from goals where id = g; get diagnostics n = row_count;
  assert n = 1, 'R devia apagar o seu objetivo';
  delete from countdowns where id = c; get diagnostics n = row_count;
  assert n = 1, 'R devia apagar a sua contagem';
  perform tests.as_admin();
end $$;

-- cumprir_guarda_quem
do $$
declare r uuid := tests.make_user('r152@t', 'R'); m uuid := tests.make_user('m152@t', 'M', 'she');
  e uuid := tests.casal15(r, m); g uuid := tests.objetivo15(r, e, 'Do R'); g2 uuid; x goals; quando timestamptz;
begin
  perform tests.as_user(m);
  update goals set done_at = now() where id = g;
  select * into x from goals where id = g;
  assert x.done_at is not null and x.done_by = m, 'cumprido pela M: ' || row_to_json(x)::text;
  quando := x.done_at;
  -- mexer noutra coisa (ou acertar a hora) não muda quem cumpriu
  perform tests.as_user(r);
  update goals set title = 'Do R, afinado' where id = g;
  update goals set done_at = quando - interval '1 day' where id = g;
  select * into x from goals where id = g;
  assert x.done_by = m, 'quem cumpriu mudou sem se desmarcar: ' || row_to_json(x)::text;

  update goals set done_at = null where id = g;
  select * into x from goals where id = g;
  assert x.done_at is null and x.done_by is null, 'desmarcado devia ficar sem quem: ' || row_to_json(x)::text;

  perform tests.throws(format('update goals set done_by = %L where id = %L', m, g), 'permission denied%');
  perform tests.throws(format('update goals set done_at = now(), done_by = %L where id = %L', m, g), 'permission denied%');

  -- ao criar também não se forja: já cumprido fica em meu nome; por cumprir fica sem ninguém
  insert into goals (space_id, author_id, title, done_at, done_by) values (e, r, 'Já feito', now(), m) returning id into g2;
  select * into x from goals where id = g2;
  assert x.done_by = r, 'insert com done_by alheio devia ficar em nome de quem criou: ' || row_to_json(x)::text;
  insert into goals (space_id, author_id, title, done_by) values (e, r, 'Por fazer', m) returning id into g2;
  select * into x from goals where id = g2;
  assert x.done_at is null and x.done_by is null, 'por cumprir não tem quem: ' || row_to_json(x)::text;
  perform tests.as_admin();
end $$;

-- limites
do $$
declare r uuid := tests.make_user('r153@t', 'R'); m uuid := tests.make_user('m153@t', 'M', 'she');
  e uuid := tests.casal15(r, m);
begin
  perform tests.as_user(r);
  insert into goals (space_id, author_id, title, note) values (e, r, repeat('t', 120), repeat('n', 1000));
  insert into goals (space_id, author_id, title) values (e, r, '  ' || repeat('t', 120) || '  '); -- conta depois de aparar
  perform tests.throws(format('insert into goals (space_id, author_id, title) values (%L, %L, %L)', e, r, repeat('t', 121)),
    '%check constraint%');
  perform tests.throws(format('insert into goals (space_id, author_id, title) values (%L, %L, %L)', e, r, '   '),
    '%check constraint%');
  perform tests.throws(format('insert into goals (space_id, author_id, title, note) values (%L, %L, %L, %L)',
    e, r, 'x', repeat('n', 1001)), '%check constraint%');
  perform tests.throws(format('insert into goals (space_id, author_id, title, category) values (%L, %L, %L, %L)',
    e, r, 'x', 'x'), '%check constraint%');
  perform tests.throws(format('update goals set title = %L', repeat('t', 121)), '%check constraint%');

  insert into countdowns (space_id, author_id, title, day, emoji) values (e, r, repeat('t', 60), current_date, repeat('e', 16));
  perform tests.throws(format('insert into countdowns (space_id, author_id, title, day) values (%L, %L, %L, current_date)',
    e, r, repeat('t', 61)), '%check constraint%');
  perform tests.throws(format('insert into countdowns (space_id, author_id, title, day) values (%L, %L, %L, current_date)',
    e, r, '   '), '%check constraint%');
  perform tests.throws(format('insert into countdowns (space_id, author_id, title, day, emoji) values (%L, %L, %L, current_date, %L)',
    e, r, 'x', repeat('e', 17)), '%check constraint%');
  perform tests.throws(format('insert into countdowns (space_id, author_id, title) values (%L, %L, %L)', e, r, 'sem dia'),
    '%not-null constraint%');
  perform tests.as_admin();
end $$;

-- estranho_nao_ve
do $$
declare r uuid := tests.make_user('r154@t', 'R'); m uuid := tests.make_user('m154@t', 'M', 'she');
  e uuid := tests.casal15(r, m); x uuid := tests.make_user('x154@t', 'X'); ex spaces;
  g uuid := tests.objetivo15(r, e, 'Do R'); c uuid := tests.contagem15(r, e, 'Do R', '2027-02-01'); n int;
begin
  perform tests.as_user(x);
  select count(*) into n from goals; assert n = 0, 'X viu objetivos alheios: ' || n;
  select count(*) into n from countdowns; assert n = 0, 'X viu contagens alheias: ' || n;
  ex := create_space();
  select count(*) into n from goals; assert n = 0, 'X, já com espaço, viu objetivos alheios';
  update goals set title = 'mudado pelo X' where id = g; get diagnostics n = row_count;
  assert n = 0, 'X editou um objetivo alheio';
  update countdowns set title = 'mudada pelo X' where id = c; get diagnostics n = row_count;
  assert n = 0, 'X editou uma contagem alheia';
  delete from goals where id = g; get diagnostics n = row_count; assert n = 0, 'X apagou um objetivo alheio';
  delete from countdowns where id = c; get diagnostics n = row_count; assert n = 0, 'X apagou uma contagem alheia';
  -- nem cria no espaço dos outros
  perform tests.throws(format('insert into goals (space_id, author_id, title) values (%L, %L, %L)', e, x, 'intruso'),
    '%row-level security%');
  perform tests.throws(format('insert into countdowns (space_id, author_id, title, day) values (%L, %L, %L, current_date)',
    e, x, 'intruso'), '%row-level security%');
  perform tests.as_admin();
  assert (select title from goals where id = g) = 'Do R' and (select title from countdowns where id = c) = 'Do R';
  set role anon;
  perform tests.throws('select 1 from goals limit 1', 'permission denied%');
  perform tests.throws('select 1 from countdowns limit 1', 'permission denied%');
  perform tests.as_admin();
end $$;

-- espaco_fechado
do $$
declare r uuid := tests.make_user('r155@t', 'R'); m uuid := tests.make_user('m155@t', 'M', 'she');
  e uuid := tests.casal15(r, m); g uuid := tests.objetivo15(r, e, 'Do R');
  c uuid := tests.contagem15(r, e, 'Do R', '2027-02-01'); n int;
begin
  perform tests.as_service(); perform leave_space_db(m, e);
  perform tests.as_user(r);
  perform tests.throws(format('insert into goals (space_id, author_id, title) values (%L, %L, %L)', e, r, 'tarde'), 'space_closed');
  perform tests.throws(format('insert into countdowns (space_id, author_id, title, day) values (%L, %L, %L, current_date)',
    e, r, 'tarde'), 'space_closed');
  perform tests.throws(format('update goals set done_at = now() where id = %L', g), 'space_closed');
  perform tests.throws(format('update countdowns set title = %L where id = %L', 'tarde', c), 'space_closed');
  -- continua a ler-se, e quem criou ainda pode apagar o que é seu
  select count(*) into n from goals where space_id = e; assert n = 1, 'o espaço fechado devia ler-se';
  delete from countdowns where id = c; get diagnostics n = row_count; assert n = 1, 'apagar o meu num espaço fechado';
  perform tests.as_admin();
end $$;

-- sair_apaga_o_meu
do $$
declare r uuid := tests.make_user('r156@t', 'R'); m uuid := tests.make_user('m156@t', 'M', 'she');
  e uuid := tests.casal15(r, m);
  do_r uuid := tests.objetivo15(r, e, 'Do R, cumprido pela M');
  do_r2 uuid := tests.objetivo15(r, e, 'Do R, cumprido pelo R');
  da_m uuid := tests.objetivo15(m, e, 'Da M');
  c_r uuid := tests.contagem15(r, e, 'Do R', '2027-02-01');
  c_m uuid := tests.contagem15(m, e, 'Da M', '2027-02-02'); x goals; n int;
begin
  perform tests.as_user(m); update goals set done_at = now() where id = do_r;
  perform tests.as_user(r); update goals set done_at = now() where id in (do_r2, da_m);

  perform tests.as_service(); perform leave_space_db(m, e); perform tests.as_admin();

  select count(*) into n from goals where space_id = e and author_id = m; assert n = 0, 'os objetivos de quem saiu ficaram';
  select count(*) into n from countdowns where space_id = e and author_id = m; assert n = 0, 'as contagens de quem saiu ficaram';
  select * into x from goals where id = do_r;
  assert found and x.done_at is not null and x.done_by is null,
    'o objetivo do R cumprido pela M devia ficar cumprido, sem quem: ' || row_to_json(x)::text;
  select * into x from goals where id = do_r2;
  assert x.done_at is not null and x.done_by = r, 'o que o R cumpriu fica como estava';

  -- R fica só com o que é dele
  perform tests.as_user(r);
  select count(*) into n from goals; assert n = 2, 'R devia ter os seus 2 objetivos, tem ' || n;
  select count(*) into n from countdowns; assert n = 1 and (select id from countdowns) = c_r, 'R devia ter a sua contagem';
  -- quem saiu já não lê
  perform tests.as_user(m);
  select count(*) into n from goals; assert n = 0, 'quem saiu ainda lê objetivos';
  select count(*) into n from countdowns; assert n = 0, 'quem saiu ainda lê contagens';
  perform tests.as_admin();
end $$;

-- apagar_conta: o que criei vai comigo; o que cumpri fica cumprido sem quem, mesmo num espaço fechado
do $$
declare r uuid := tests.make_user('r157@t', 'R'); m uuid := tests.make_user('m157@t', 'M', 'she');
  e uuid := tests.casal15(r, m); do_r uuid := tests.objetivo15(r, e, 'Do R');
  da_m uuid := tests.objetivo15(m, e, 'Da M'); c_m uuid := tests.contagem15(m, e, 'Da M', '2027-02-02'); x goals; n int;
begin
  perform tests.as_user(m); update goals set done_at = now() where id = do_r;
  perform tests.as_service(); perform leave_space_db(r, e); perform tests.as_admin(); -- fecha o espaço; M fica
  -- (o do R já saiu com ele; repõe-se um cumprido pela M, como se a conta fosse apagada sem sair primeiro)
  -- (o trigger só deixa `done_by` a quem cumpre pela app: aqui acerta-se à mão, com o dono das tabelas)
  insert into goals (id, space_id, author_id, title, done_at) values (do_r, e, r, 'Do R', now());
  update goals set done_by = m where id = do_r;
  delete from auth.users where id = m;
  select * into x from goals where id = do_r;
  assert found and x.done_at is not null and x.done_by is null, 'set null num espaço fechado: ' || row_to_json(x)::text;
  select count(*) into n from goals where id = da_m; assert n = 0, 'os objetivos da conta apagada ficaram';
  select count(*) into n from countdowns where id = c_m; assert n = 0, 'as contagens da conta apagada ficaram';
end $$;

-- exportar
do $$
declare r uuid := tests.make_user('r158@t', 'R'); m uuid := tests.make_user('m158@t', 'M', 'she');
  e uuid := tests.casal15(r, m); da_m uuid; c_m uuid; j jsonb;
begin
  perform tests.as_user(m);
  insert into goals (space_id, author_id, title, category, note, target_date)
    values (e, m, 'Objetivo da M', 'home', 'nota da M', '2027-09-01') returning id into da_m;
  update goals set done_at = now() where id = da_m;
  insert into countdowns (space_id, author_id, title, day, emoji, yearly)
    values (e, m, 'Contagem da M', '2027-04-10', '✈️', true) returning id into c_m;
  perform tests.as_admin();
  perform tests.objetivo15(r, e, 'Objetivo escondido do R');
  perform tests.contagem15(r, e, 'Contagem escondida do R', '2027-02-01');

  perform tests.as_user(m);
  j := export_my_data();
  assert j ?& array['profile', 'diary', 'moments', 'question_answers', 'custom_questions', 'goals', 'countdowns'],
    'faltam chaves: ' || j::text;
  assert jsonb_array_length(j -> 'goals') = 1, (j -> 'goals')::text;
  assert (select array_agg(k order by k) from jsonb_object_keys(j #> '{goals,0}') k)
    = array['category', 'created_at', 'done_at', 'id', 'note', 'space_id', 'target_date', 'title'], (j #> '{goals,0}')::text;
  assert j #>> '{goals,0,id}' = da_m::text and j #>> '{goals,0,space_id}' = e::text
    and j #>> '{goals,0,title}' = 'Objetivo da M' and j #>> '{goals,0,category}' = 'home'
    and j #>> '{goals,0,note}' = 'nota da M' and j #>> '{goals,0,target_date}' = '2027-09-01'
    and j #>> '{goals,0,done_at}' is not null, (j #> '{goals,0}')::text;
  assert jsonb_array_length(j -> 'countdowns') = 1, (j -> 'countdowns')::text;
  assert (select array_agg(k order by k) from jsonb_object_keys(j #> '{countdowns,0}') k)
    = array['day', 'emoji', 'id', 'space_id', 'title', 'yearly'], (j #> '{countdowns,0}')::text;
  assert j #>> '{countdowns,0,id}' = c_m::text and j #>> '{countdowns,0,space_id}' = e::text
    and j #>> '{countdowns,0,title}' = 'Contagem da M' and j #>> '{countdowns,0,day}' = '2027-04-10'
    and j #>> '{countdowns,0,emoji}' = '✈️' and (j #> '{countdowns,0,yearly}')::boolean, (j #> '{countdowns,0}')::text;
  assert position('escondid' in j::text) = 0, 'exportou o que é do par';
  -- sem nada: listas vazias
  perform tests.as_user(tests.make_user('x158@t', 'X'));
  j := export_my_data();
  assert j -> 'goals' = '[]'::jsonb and j -> 'countdowns' = '[]'::jsonb;
  perform tests.as_admin();
end $$;

-- resumo
do $$
declare r uuid := tests.make_user('r159@t', 'R'); m uuid := tests.make_user('m159@t', 'M', 'she');
  e uuid := tests.casal15(r, m); x uuid := tests.make_user('x159@t', 'X'); ex spaces;
  g1 uuid := tests.objetivo15(r, e, 'Um'); g2 uuid := tests.objetivo15(r, e, 'Dois');
  g3 uuid := tests.objetivo15(m, e, 'Três'); s record;
begin
  -- os objetivos de outro casal não contam
  perform tests.as_user(x); ex := create_space();
  insert into goals (space_id, author_id, title, done_at) values (ex.id, x, 'Do X', now());
  perform tests.as_user(m); update goals set done_at = now() where id = g1;
  select * into s from nos_summary();
  assert s.goals_done = 1 and s.goals_total = 3, 'resumo da M: ' || row_to_json(s)::text;
  assert s.questions_waiting = 0 and s.capsules_to_open = 0, row_to_json(s)::text;
  perform tests.as_user(r);
  select * into s from nos_summary();
  assert s.goals_done = 1 and s.goals_total = 3, 'resumo do R: ' || row_to_json(s)::text;
  perform tests.as_user(x);
  select * into s from nos_summary();
  assert s.goals_done = 1 and s.goals_total = 1, 'resumo do X: ' || row_to_json(s)::text;
  -- sem espaço: zeros
  perform tests.as_user(tests.make_user('y159@t', 'Y'));
  select * into s from nos_summary();
  assert s.goals_done = 0 and s.goals_total = 0, row_to_json(s)::text;
  perform tests.as_admin();
end $$;

-- limpeza_apaga_espaco
do $$
declare r uuid := tests.make_user('r1510@t', 'R'); m uuid := tests.make_user('m1510@t', 'M', 'she');
  e uuid := tests.casal15(r, m); do_r uuid := tests.objetivo15(r, e, 'Do R');
  da_m uuid := tests.objetivo15(m, e, 'Da M'); j jsonb; n int;
begin
  perform tests.contagem15(r, e, 'Do R', '2027-02-01');
  perform tests.contagem15(m, e, 'Da M', '2027-02-02');
  perform tests.as_user(m); update goals set done_at = now() where id = do_r;
  perform tests.as_user(r); update goals set done_at = now() where id = da_m;
  -- o segundo a sair já sai de um espaço fechado
  perform tests.as_service(); perform leave_space_db(m, e); perform leave_space_db(r, e);
  perform tests.as_admin();
  select count(*) into n from goals where space_id = e; assert n = 0, 'ficaram objetivos: ' || n;
  select count(*) into n from countdowns where space_id = e; assert n = 0, 'ficaram contagens: ' || n;
  -- e um espaço que ainda tem linhas (contas apagadas à mão não passam por leave_space_db)
  insert into goals (space_id, author_id, title, done_at) values (e, r, 'ficou', now());
  insert into countdowns (space_id, author_id, title, day) values (e, m, 'ficou', current_date);

  perform tests.as_service(); j := daily_cleanup(); perform tests.as_admin();
  assert (j ->> 'spaces')::int >= 1, j::text;
  select count(*) into n from spaces where id = e; assert n = 0, 'o espaço vazio devia ser apagado';
  select count(*) into n from goals where space_id = e; assert n = 0, 'os objetivos vão com o espaço';
  select count(*) into n from countdowns where space_id = e; assert n = 0, 'as contagens vão com o espaço';
end $$;

-- servico_le: a chave de serviço lê e escreve; as regras da tabela valem para todos
do $$
declare r uuid := tests.make_user('r1511@t', 'R'); m uuid := tests.make_user('m1511@t', 'M', 'she');
  e uuid := tests.casal15(r, m); g uuid := tests.objetivo15(r, e, 'Do R');
  c uuid := tests.contagem15(r, e, 'Do R', '2027-02-01'); n int;
begin
  perform tests.as_service();
  select count(*) into n from goals where space_id = e; assert n = 1, 'o serviço devia ler o objetivo: ' || n;
  select count(*) into n from countdowns where space_id = e; assert n = 1, 'o serviço devia ler a contagem: ' || n;
  update goals set note = 'do serviço' where id = g; get diagnostics n = row_count; assert n = 1;
  delete from countdowns where id = c; get diagnostics n = row_count; assert n = 1;
  perform tests.throws(format('insert into goals (space_id, author_id, title) values (%L, %L, %L)', e, r, repeat('t', 121)),
    '%check constraint%');
  perform tests.as_admin();
end $$;

-- estrutura: RLS, políticas, índices e permissões por coluna
do $$
declare t text; n int;
begin
  foreach t in array array['goals', 'countdowns'] loop
    assert (select relrowsecurity from pg_class where oid = ('public.' || t)::regclass), t || ' sem RLS';
    select count(*) into n from pg_policies where schemaname = 'public' and tablename = t;
    assert n = 4, t || ' devia ter 4 políticas, tem ' || n;
    assert has_table_privilege('authenticated', 'public.' || t, 'select, insert, delete'), t || ': permissões da app';
    assert not has_table_privilege('authenticated', 'public.' || t, 'update'), t || ': update só por coluna';
    assert not has_table_privilege('anon', 'public.' || t, 'select'), t || ' aberta a anon';
    assert has_table_privilege('service_role', 'public.' || t, 'select, insert, update, delete'), t || ': service_role';
  end loop;
  assert (select array_agg(column_name::text order by column_name::text) from information_schema.column_privileges
          where grantee = 'authenticated' and table_name = 'goals' and privilege_type = 'UPDATE')
    = array['category', 'done_at', 'note', 'target_date', 'title'], 'colunas editáveis de goals';
  assert (select array_agg(column_name::text order by column_name::text) from information_schema.column_privileges
          where grantee = 'authenticated' and table_name = 'countdowns' and privilege_type = 'UPDATE')
    = array['day', 'emoji', 'title', 'yearly'], 'colunas editáveis de countdowns';
  assert (select array_agg(indexname::text order by indexname::text) from pg_indexes
          where schemaname = 'public' and tablename in ('goals', 'countdowns') and indexname not like '%_pkey')
    = array['countdowns_author_idx', 'countdowns_space_idx', 'goals_author_idx', 'goals_done_by_idx', 'goals_space_idx'],
    'índices das chaves estrangeiras';
end $$;
