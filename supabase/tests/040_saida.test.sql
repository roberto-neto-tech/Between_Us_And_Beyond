-- Exportar, sair do espaço, espaço fechado.

create function tests.casal4(p_r uuid, p_m uuid) returns uuid language plpgsql as $$
declare e espacos;
begin
  perform tests.como(p_r); e := criar_espaco();
  perform tests.como(p_m); perform entrar_espaco(e.codigo);
  perform tests.como_admin();
  return e.id;
end $$;

create function tests.hoje4() returns date language sql as
$$ select (now() at time zone 'Europe/Lisbon')::date $$;

create function tests.momento(p_e uuid, p_u uuid, p_titulo text) returns void language plpgsql as $$
begin
  insert into momentos (espaco_id, autor_id, titulo, dia) values (p_e, p_u, p_titulo, tests.hoje4());
end $$;

-- exporta_so_o_meu
do $$
declare r uuid := tests.utilizador('r40@t', 'R'); m uuid := tests.utilizador('m40@t', 'M', 'ela');
  e uuid := tests.casal4(r, m); j jsonb;
begin
  perform tests.como(m); perform escrever_diario(tests.hoje4(), 'segredo da M');
  perform tests.como(r); perform escrever_diario(tests.hoje4(), 'texto do R');
  perform tests.como_admin();
  perform tests.momento(e, r, 'momento do R'); perform tests.momento(e, m, 'momento da M');
  perform tests.como(r);
  j := exportar_meus_dados();
  assert j #>> '{perfil,nome}' = 'R';
  assert jsonb_array_length(j -> 'diario') = 1, 'diário: ' || (j -> 'diario')::text;
  assert j #>> '{diario,0,texto}' = 'texto do R';
  assert jsonb_array_length(j -> 'momentos') = 1;
  assert j #>> '{momentos,0,titulo}' = 'momento do R';
  assert position('segredo da M' in j::text) = 0 and position('momento da M' in j::text) = 0, 'exportou dados do par';
  perform tests.como_admin();
end $$;

-- sair_apaga_o_meu
do $$
declare r uuid := tests.utilizador('r41@t', 'R'); m uuid := tests.utilizador('m41@t', 'M', 'ela');
  e uuid := tests.casal4(r, m); x record; n int;
begin
  perform tests.como(r); perform escrever_diario(tests.hoje4(), 'texto do R');
  perform tests.como(m); perform escrever_diario(tests.hoje4(), 'texto da M');
  perform tests.como_admin();
  perform tests.momento(e, r, 'momento do R'); perform tests.momento(e, m, 'momento da M');
  delete from avisos;
  insert into avisos (para, tipo) values (m, 'par_escreveu');
  perform tests.como_servico(); perform sair_do_espaco_bd(r, e); perform tests.como_admin();
  assert (select estado from membros where espaco_id = e and user_id = r) = 'saiu';
  assert (select fechado from espacos where id = e);
  assert not exists (select 1 from avisos where para = m and enviado_em is null and tipo in ('par_escreveu', 'revelado')), 'aviso pendente ficou';
  perform tests.como(m);
  select * into x from dias_diario(p_espaco => e);
  assert x.par_apagado, 'par_apagado devia ser true';
  assert x.par_texto is null and not x.par_escreveu;
  assert x.meu_texto = 'texto da M';
  perform tests.como_admin();
  select count(*) into n from momentos where espaco_id = e and autor_id = r; assert n = 0, 'momentos de R ficaram';
  select count(*) into n from momentos where espaco_id = e and autor_id = m; assert n = 1, 'momentos de M desapareceram';
  -- quem não é membro não sai
  perform tests.como_servico();
  perform tests.erro(format('select sair_do_espaco_bd(%L, %L)', gen_random_uuid(), e), 'sem_espaco');
  perform tests.como_admin();
end $$;

-- sair_limpa_icone_foto
do $$
declare r uuid := tests.utilizador('r42@t', 'R'); m uuid := tests.utilizador('m42@t', 'M', 'ela');
  e uuid := tests.casal4(r, m);
begin
  update espacos set icone_foto = e::text || '/' || r::text || '/a.jpg' where id = e;
  perform tests.como_servico(); perform sair_do_espaco_bd(r, e); perform tests.como_admin();
  assert (select icone_foto from espacos where id = e) is null;
  -- ícone da M fica
  r := tests.utilizador('r42b@t', 'R2'); m := tests.utilizador('m42b@t', 'M2', 'ela'); e := tests.casal4(r, m);
  update espacos set icone_foto = e::text || '/' || m::text || '/a.jpg' where id = e;
  perform tests.como_servico(); perform sair_do_espaco_bd(r, e); perform tests.como_admin();
  assert (select icone_foto from espacos where id = e) is not null;
end $$;

-- fechado_nao_escreve (M ainda cria momentos)
do $$
declare r uuid := tests.utilizador('r43@t', 'R'); m uuid := tests.utilizador('m43@t', 'M', 'ela');
  e uuid := tests.casal4(r, m); n int;
begin
  perform tests.como_servico(); perform sair_do_espaco_bd(r, e);
  perform tests.como(m);
  perform tests.erro(format('select escrever_diario(%L, %L)', tests.hoje4(), 'x'), 'espaco_fechado');
  insert into momentos (espaco_id, autor_id, titulo, dia) values (e, m, 'depois', tests.hoje4());
  select count(*) into n from momentos where autor_id = m; assert n = 1;
  perform tests.como_admin();
end $$;

-- fechado_nao_aceita_convite + conta apagada não reabre
do $$
declare r uuid := tests.utilizador('r44@t', 'R'); m uuid := tests.utilizador('m44@t', 'M', 'ela');
  x uuid := tests.utilizador('x44@t', 'X'); e uuid := tests.casal4(r, m); cod text;
begin
  select codigo into cod from espacos where id = e;
  perform tests.como_servico(); perform sair_do_espaco_bd(r, e);
  perform tests.como(x);
  perform tests.erro(format('select entrar_espaco(%L)', cod), 'codigo_invalido');
  perform tests.como_admin();
  delete from auth.users where id = r;
  perform tests.como(x);
  perform tests.erro(format('select entrar_espaco(%L)', cod), 'codigo_invalido');
  perform tests.como_admin();
end $$;

-- cliente_nao_chama
do $$
declare r uuid := tests.utilizador('r45@t', 'R'); m uuid := tests.utilizador('m45@t', 'M', 'ela');
  e uuid := tests.casal4(r, m);
begin
  perform tests.como(r);
  perform tests.erro(format('select sair_do_espaco_bd(%L, %L)', r, e), 'permission denied%');
  perform tests.erro('select criar_lembretes(now())', 'permission denied%');
  perform tests.como_admin();
end $$;

-- novo_espaco_arquiva
do $$
declare r uuid := tests.utilizador('r46@t', 'R'); m uuid := tests.utilizador('m46@t', 'M', 'ela');
  e uuid := tests.casal4(r, m); novo espacos; n int;
begin
  perform tests.como(m); perform escrever_diario(tests.hoje4(), 'da M');
  perform tests.como_servico(); perform sair_do_espaco_bd(r, e);
  perform tests.como(m); novo := criar_espaco();
  assert novo.id <> e;
  perform tests.como_admin();
  assert (select estado from membros where espaco_id = e and user_id = m) = 'arquivado';
  perform tests.como(m);
  select count(*) into n from dias_diario(p_espaco => e);
  assert n = 1, 'arquivo devia continuar legível';
  perform tests.como_admin();
end $$;

-- sair_nao_apaga_avisos_de_outro_espaco
do $$
declare r uuid := tests.utilizador('r47@t', 'R'); m uuid := tests.utilizador('m47@t', 'M', 'ela');
  n uuid := tests.utilizador('n47@t', 'N'); e uuid := tests.casal4(r, m); e2 uuid; cod text;
begin
  perform tests.como_servico(); perform sair_do_espaco_bd(m, e);
  perform tests.como(m); e2 := (criar_espaco()).id;
  perform tests.como_admin(); select codigo into cod from espacos where id = e2;
  perform tests.como(n); perform entrar_espaco(cod);
  perform tests.como_admin();
  delete from avisos;
  insert into avisos (para, tipo) values (m, 'par_escreveu');  -- vem de N, no espaço novo
  perform tests.como_servico(); perform sair_do_espaco_bd(r, e); perform tests.como_admin();
  assert exists (select 1 from avisos where para = m and tipo = 'par_escreveu' and enviado_em is null), 'aviso do espaço novo foi apagado';
end $$;
