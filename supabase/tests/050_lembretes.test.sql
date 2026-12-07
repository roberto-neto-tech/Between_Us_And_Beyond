-- Lembretes diários.
create function tests.casal5(p_r uuid, p_m uuid) returns uuid language plpgsql as $$
declare e espacos;
begin
  perform tests.como(p_r); e := criar_espaco();
  perform tests.como(p_m); perform entrar_espaco(e.codigo);
  perform tests.como_admin();
  return e.id;
end $$;

-- lembrete_21h (R sem entrada; M com entrada hoje; nada duplicado)
do $$
declare r uuid := tests.utilizador('r50@t', 'R'); m uuid := tests.utilizador('m50@t', 'M', 'ela');
  e uuid := tests.casal5(r, m); agora timestamptz := '2026-12-08 21:05:00+00'; n int; a record;
begin
  insert into diario (espaco_id, autor_id, dia, texto) values (e, m, '2026-12-08', 'hoje');
  delete from avisos;
  perform tests.como_servico();
  n := criar_lembretes(agora); assert n = 1, 'esperava 1, deu ' || n;
  n := criar_lembretes(agora); assert n = 0, 'segunda chamada devia dar 0';
  perform tests.como_admin();
  select * into a from avisos where tipo = 'lembrete';
  assert a.para = r;
  assert a.dados = jsonb_build_object('par_nome', 'M', 'par_tratamento', 'ela'), a.dados::text;
  assert (select ultimo_lembrete from perfis where user_id = r) = '2026-12-08';
  assert (select ultimo_lembrete from perfis where user_id = m) is null;
end $$;

-- sem_par: dados com nulls
do $$
declare r uuid := tests.utilizador('r51@t', 'R'); e uuid := tests.casal5(r, tests.utilizador('m51@t', 'M'));
  s uuid := tests.utilizador('s51@t', 'S'); e2 espacos; a record;
begin
  perform tests.como(s); e2 := criar_espaco(); perform tests.como_admin();
  update perfis set lembrete_ativo = false where user_id in (r, (select user_id from membros where espaco_id = e and user_id <> r));
  delete from avisos;
  perform tests.como_servico(); perform criar_lembretes('2026-12-08 21:05:00+00'); perform tests.como_admin();
  select * into a from avisos where para = s;
  assert a.dados ? 'par_nome' and a.dados -> 'par_nome' = 'null'::jsonb and a.dados -> 'par_tratamento' = 'null'::jsonb, a.dados::text;
end $$;

-- desligado
do $$
declare r uuid := tests.utilizador('r52@t', 'R'); e uuid := tests.casal5(r, tests.utilizador('m52@t', 'M'));
begin
  update perfis set lembrete_ativo = false;
  delete from avisos;
  perform tests.como_servico();
  assert criar_lembretes('2026-12-08 21:05:00+00') = 0;
  perform tests.como_admin();
end $$;

-- antes_da_hora (20:59 em Lisboa = 20:59Z no inverno) e espaço fechado
do $$
declare r uuid := tests.utilizador('r53@t', 'R'); m uuid := tests.utilizador('m53@t', 'M', 'ela');
  e uuid := tests.casal5(r, m);
begin
  update perfis set lembrete_ativo = false where user_id <> r and user_id <> m;
  delete from avisos;
  perform tests.como_servico();
  assert criar_lembretes('2026-12-08 20:59:00+00') = 0, 'antes da hora';
  perform sair_do_espaco_bd(m, e);
  perform tests.como_admin();
  update perfis set lembrete_ativo = true where user_id = r;
  perform tests.como_servico();
  assert criar_lembretes('2026-12-08 21:05:00+00') = 0, 'espaço fechado não tem lembrete';
  perform tests.como_admin();
end $$;

-- fuso: Lisboa em verão, e dia local diferente do UTC
do $$
declare r uuid := tests.utilizador('r54@t', 'R'); e uuid := tests.casal5(r, tests.utilizador('m54@t', 'M'));
begin
  update perfis set lembrete_ativo = false where user_id <> r;
  update perfis set fuso = 'Pacific/Auckland' where user_id = r;
  delete from avisos;
  perform tests.como_servico();
  -- 08:30 UTC = 21:30 do mesmo dia em Auckland (NZDT, +13)
  assert criar_lembretes('2026-12-08 08:30:00+00') = 1, 'Auckland 21:30';
  perform tests.como_admin();
  assert (select ultimo_lembrete from perfis where user_id = r) = '2026-12-08';
end $$;
