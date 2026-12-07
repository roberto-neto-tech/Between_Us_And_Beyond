-- Diário a dois às cegas.

-- Auxiliar: cria R e M (opcional) no mesmo espaço; devolve o id do espaço.
create function tests.casal(p_r uuid, p_m uuid) returns uuid language plpgsql as $$
declare e espacos;
begin
  perform tests.como(p_r); e := criar_espaco();
  if p_m is not null then perform tests.como(p_m); perform entrar_espaco(e.codigo); end if;
  perform tests.como_admin();
  return e.id;
end $$;

create function tests.hoje() returns date language sql as
$$ select (now() at time zone 'Europe/Lisbon')::date $$;

-- as_cegas
do $$
declare r uuid := tests.utilizador('r1@t', 'R'); m uuid := tests.utilizador('m1@t', 'M', 'ela');
  e uuid := tests.casal(r, m); x record; n int;
begin
  perform tests.como(m); perform escrever_diario(tests.hoje(), 'segredo');
  perform tests.como(r);
  select count(*) into n from dias_diario(); assert n = 1, 'R devia ver 1 dia';
  select * into x from dias_diario();
  assert x.dia = tests.hoje();
  assert x.par_escreveu, 'par_escreveu devia ser true';
  assert x.par_texto is null, 'texto do par revelado antes de R escrever';
  assert x.meu_texto is null;
  perform escrever_diario(tests.hoje(), 'o meu');
  select * into x from dias_diario();
  assert x.par_texto = 'segredo', 'texto do par devia aparecer: ' || coalesce(x.par_texto, 'null');
  assert x.meu_texto = 'o meu';
  -- e M também vê o de R
  perform tests.como(m);
  select * into x from dias_diario();
  assert x.par_texto = 'o meu' and x.meu_texto = 'segredo';
  perform tests.como_admin();
end $$;

-- cliente_nao_le_tabela
do $$
declare r uuid := tests.utilizador('r2@t', 'R'); e uuid := tests.casal(r, null);
begin
  perform tests.como(r);
  perform tests.erro('select * from diario', 'permission denied%');
  perform tests.erro('select * from avisos', 'permission denied%');
  perform tests.erro(format('insert into diario (espaco_id, autor_id, dia, texto) values (%L, %L, current_date, %L)', e, r, 'x'), 'permission denied%');
  perform tests.erro('insert into avisos (para, tipo) values (auth.uid(), ''lembrete'')', 'permission denied%');
  perform tests.como_admin();
end $$;

-- procura_nao_revela
do $$
declare r uuid := tests.utilizador('r3@t', 'R'); m uuid := tests.utilizador('m3@t', 'M', 'ela');
  e uuid := tests.casal(r, m); n int;
begin
  perform tests.como(m); perform escrever_diario(tests.hoje(), 'segredo');
  perform tests.como(r);
  select count(*) into n from dias_diario(p_procura => 'segredo');
  assert n = 0, 'a procura revelou o texto às cegas';
  select count(*) into n from dias_diario(p_procura => 'seg');
  assert n = 0, 'a procura parcial revelou o texto às cegas';
  -- depois de R escrever, já encontra
  perform escrever_diario(tests.hoje(), 'outra coisa');
  select count(*) into n from dias_diario(p_procura => 'SEGREDO');
  assert n = 1, 'devia encontrar depois de revelado';
  select count(*) into n from dias_diario(p_procura => 'outra');
  assert n = 1, 'devia encontrar o meu texto';
  perform tests.como_admin();
end $$;

-- limite_7_dias
do $$
declare r uuid := tests.utilizador('r4@t', 'R'); e uuid := tests.casal(r, null);
begin
  perform tests.como(r);
  perform escrever_diario(tests.hoje() - 7, 'há uma semana');
  perform tests.erro(format('select escrever_diario(%L, %L)', tests.hoje() - 8, 'x'), 'dia_fora_do_limite');
  perform tests.erro(format('select escrever_diario(%L, %L)', tests.hoje() + 1, 'x'), 'dia_fora_do_limite');
  perform tests.erro(format('select escrever_diario(null, %L)', 'x'), 'dia_fora_do_limite');
  perform tests.como_admin();
end $$;

-- fuso_define_o_dia
do $$
declare r uuid := tests.utilizador('r5@t', 'R'); e uuid := tests.casal(r, null);
  kir date := (now() at time zone 'Pacific/Kiritimati')::date; n int;
begin
  perform tests.como(r);
  -- com o fuso de Lisboa, o dia de Kiritimati só é aceite se já for o mesmo dia em Lisboa
  if kir > tests.hoje() then
    perform tests.erro(format('select escrever_diario(%L, %L)', kir, 'x'), 'dia_fora_do_limite');
  end if;
  perform guardar_perfil('R', 'ele', 'Pacific/Kiritimati');
  perform escrever_diario(kir, 'do outro lado do mundo');
  select count(*) into n from dias_diario() where dia = kir; assert n = 1;
  perform tests.como_admin();
end $$;

-- texto_vazio
do $$
declare r uuid := tests.utilizador('r6@t', 'R'); e uuid := tests.casal(r, null);
begin
  perform tests.como(r);
  perform tests.erro(format('select escrever_diario(%L, %L)', tests.hoje(), '   '), 'texto_vazio');
  perform tests.erro(format('select escrever_diario(%L, null)', tests.hoje()), 'texto_vazio');
  perform tests.erro(format('select escrever_diario(%L, %L)', tests.hoje(), repeat('a', 2001)), 'texto_longo');
  perform escrever_diario(tests.hoje(), repeat('a', 2000));
  perform tests.como_admin();
end $$;

-- editar_nao_avisa
do $$
declare r uuid := tests.utilizador('r7@t', 'Roberto'); m uuid := tests.utilizador('m7@t', 'Marina', 'ela');
  e uuid := tests.casal(r, m); n int; a avisos;
begin
  perform tests.como(r); perform escrever_diario(tests.hoje(), 'segredo');
  perform tests.como_admin();
  select count(*) into n from avisos where para = m; assert n = 1, 'esperava 1 aviso, há ' || n;
  select * into a from avisos where para = m;
  assert a.tipo = 'par_escreveu', 'tipo: ' || a.tipo;
  assert not (a.dados::text like '%segredo%'), 'o aviso leva o texto';
  assert a.dados = jsonb_build_object('autor_nome', 'Roberto', 'autor_tratamento', 'ele', 'dia', tests.hoje()),
    'dados: ' || a.dados::text;
  select count(*) into n from avisos where para = r; assert n = 0, 'R não devia receber aviso';
  perform tests.como(r); perform escrever_diario(tests.hoje(), 'segredo editado');
  perform tests.como_admin();
  select count(*) into n from avisos where para in (r, m); assert n = 1, 'editar criou outro aviso';
end $$;

-- aviso_revelado
do $$
declare r uuid := tests.utilizador('r8@t', 'R'); m uuid := tests.utilizador('m8@t', 'M', 'ela');
  e uuid := tests.casal(r, m); t text;
begin
  perform tests.como(m); perform escrever_diario(tests.hoje(), 'primeiro');
  perform tests.como(r); perform escrever_diario(tests.hoje(), 'depois');
  perform tests.como_admin();
  select tipo into t from avisos where para = m order by id desc limit 1;
  assert t = 'revelado', 'tipo: ' || coalesce(t, 'null');
  select tipo into t from avisos where para = r order by id desc limit 1;
  assert t = 'par_escreveu', 'tipo para R: ' || coalesce(t, 'null');
end $$;

-- sempre_visivel
do $$
declare r uuid := tests.utilizador('r9@t', 'R'); m uuid := tests.utilizador('m9@t', 'M', 'ela');
  e uuid := tests.casal(r, m); x record;
begin
  insert into diario (espaco_id, autor_id, dia, texto, sempre_visivel)
  values (e, m, '2024-05-01', 'importado', true);
  perform tests.como(r);
  select * into x from dias_diario() where dia = '2024-05-01';
  assert x.par_texto = 'importado', 'R devia ver a entrada importada';
  perform tests.como_admin();
end $$;

-- apagado_nao_aparece
do $$
declare r uuid := tests.utilizador('r9b@t', 'R'); m uuid := tests.utilizador('m9b@t', 'M', 'ela');
  e uuid := tests.casal(r, m); x record;
begin
  insert into diario (espaco_id, autor_id, dia, texto, apagado, sempre_visivel)
  values (e, m, '2024-05-02', 'apagado', true, true);
  insert into diario (espaco_id, autor_id, dia, texto) values (e, r, '2024-05-02', 'meu');
  perform tests.como(r);
  select * into x from dias_diario() where dia = '2024-05-02';
  assert x.par_texto is null and not x.par_escreveu, 'entrada apagada visível';
  perform tests.como_admin();
end $$;

-- sozinho_pode_escrever
do $$
declare r uuid := tests.utilizador('r10@t', 'R'); e uuid := tests.casal(r, null); x record; n int;
begin
  perform tests.como(r); perform escrever_diario(tests.hoje(), 'sozinho');
  select * into x from dias_diario();
  assert not x.par_escreveu and x.par_texto is null and x.meu_texto = 'sozinho';
  perform tests.como_admin();
  select count(*) into n from avisos where para = r; assert n = 0, 'não devia haver avisos';
end $$;

-- par_arquivado_nao_recebe_aviso
do $$
declare r uuid := tests.utilizador('r10b@t', 'R'); m uuid := tests.utilizador('m10b@t', 'M', 'ela');
  e uuid := tests.casal(r, m); n int;
begin
  update membros set estado = 'arquivado' where espaco_id = e and user_id = m;
  perform tests.como(r); perform escrever_diario(tests.hoje(), 'ninguém lê');
  perform tests.como_admin();
  select count(*) into n from avisos where para in (r, m); assert n = 0, 'par arquivado recebeu aviso';
end $$;

-- espaco_fechado e sem_espaco
do $$
declare r uuid := tests.utilizador('r10c@t', 'R'); e uuid := tests.casal(r, null);
  s uuid := tests.utilizador('s10c@t', 'S');
begin
  update espacos set fechado = true where id = e;
  perform tests.como(r);
  perform tests.erro(format('select escrever_diario(%L, %L)', tests.hoje(), 'x'), 'espaco_fechado');
  perform tests.como(s);
  perform tests.erro(format('select escrever_diario(%L, %L)', tests.hoje(), 'x'), 'sem_espaco');
  perform tests.erro('select * from dias_diario()', 'sem_espaco');
  perform tests.como_admin();
end $$;

-- estranho_bloqueado
do $$
declare r uuid := tests.utilizador('r11@t', 'R'); m uuid := tests.utilizador('m11@t', 'M', 'ela');
  x uuid := tests.utilizador('x11@t', 'X'); e uuid := tests.casal(r, m);
begin
  perform tests.como(r); perform escrever_diario(tests.hoje(), 'nosso');
  perform tests.como(x);
  perform tests.erro(format('select * from dias_diario(p_espaco => %L)', e), 'sem_espaco');
  perform tests.erro(format('select * from estatisticas_diario(p_espaco => %L)', e), 'sem_espaco');
  perform criar_espaco();
  perform tests.erro(format('select * from dias_diario(p_espaco => %L)', e), 'sem_espaco');
  perform tests.como_admin();
end $$;

-- contador
do $$
declare r uuid := tests.utilizador('r12@t', 'R'); m uuid := tests.utilizador('m12@t', 'M', 'ela');
  e uuid := tests.casal(r, m); n int;
begin
  perform tests.como(r);
  perform escrever_diario(tests.hoje(), 'a'); perform escrever_diario(tests.hoje() - 1, 'b');
  perform escrever_diario(tests.hoje() - 2, 'c');
  perform tests.como(m);
  perform escrever_diario(tests.hoje(), 'a'); perform escrever_diario(tests.hoje() - 1, 'b');
  select dias_juntos into n from estatisticas_diario(); assert n = 2, 'dias_juntos M: ' || n;
  perform tests.como(r);
  select dias_juntos into n from estatisticas_diario(e); assert n = 2, 'dias_juntos R: ' || n;
  perform tests.como_admin();
end $$;

-- paginacao
do $$
declare r uuid := tests.utilizador('r13@t', 'R'); e uuid := tests.casal(r, null); d date[]; n int;
begin
  perform tests.como(r);
  for i in 0..5 loop perform escrever_diario(tests.hoje() - i, 'd' || i); end loop;
  select array_agg(dia) into d from dias_diario(p_limite => 2);
  assert d = array[tests.hoje(), tests.hoje() - 1], 'ordem/limite errados';
  select array_agg(dia) into d from dias_diario(p_antes => tests.hoje() - 1, p_limite => 2);
  assert d = array[tests.hoje() - 2, tests.hoje() - 3], 'p_antes errado';
  select count(*) into n from dias_diario(p_limite => -5); assert n = 0;
  perform tests.como_admin();
end $$;
