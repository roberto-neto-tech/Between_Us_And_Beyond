-- Exportar, sair do espaço, espaço fechado.

create function tests.casal4(p_r uuid, p_m uuid) returns uuid language plpgsql as $$
declare e spaces;
begin
  perform tests.as_user(p_r); e := create_space();
  perform tests.as_user(p_m); perform tests.join_space_code(e.code);
  perform tests.as_admin();
  return e.id;
end $$;

create function tests.hoje4() returns date language sql as
$$ select (now() at time zone 'Europe/Lisbon')::date $$;

create function tests.make_moment(p_e uuid, p_u uuid, p_title text) returns void language plpgsql as $$
begin
  insert into moments (space_id, author_id, title, day) values (p_e, p_u, p_title, tests.hoje4());
end $$;

-- exporta_so_o_meu
do $$
declare r uuid := tests.make_user('r40@t', 'R'); m uuid := tests.make_user('m40@t', 'M', 'she');
  e uuid := tests.casal4(r, m); j jsonb;
begin
  perform tests.as_user(m); perform write_diary(tests.hoje4(), 'segredo da M');
  perform tests.as_user(r); perform write_diary(tests.hoje4(), 'texto do R');
  perform tests.as_admin();
  perform tests.make_moment(e, r, 'momento do R'); perform tests.make_moment(e, m, 'momento da M');
  perform tests.as_user(r);
  j := export_my_data();
  assert j #>> '{profile,name}' = 'R';
  assert jsonb_array_length(j -> 'diary') = 1, 'diário: ' || (j -> 'diary')::text;
  assert j #>> '{diary,0,body}' = 'texto do R';
  assert jsonb_array_length(j -> 'moments') = 1;
  assert j #>> '{moments,0,title}' = 'momento do R';
  assert position('segredo da M' in j::text) = 0 and position('momento da M' in j::text) = 0, 'exportou dados do par';
  perform tests.as_admin();
end $$;

-- sair_apaga_o_meu
do $$
declare r uuid := tests.make_user('r41@t', 'R'); m uuid := tests.make_user('m41@t', 'M', 'she');
  e uuid := tests.casal4(r, m); x record; n int;
begin
  perform tests.as_user(r); perform write_diary(tests.hoje4(), 'texto do R');
  perform tests.as_user(m); perform write_diary(tests.hoje4(), 'texto da M');
  perform tests.as_admin();
  perform tests.make_moment(e, r, 'momento do R'); perform tests.make_moment(e, m, 'momento da M');
  delete from notifications;
  insert into notifications (recipient_id, kind) values (m, 'partner_wrote');
  perform tests.as_service(); perform leave_space_db(r, e); perform tests.as_admin();
  assert (select status from members where space_id = e and user_id = r) = 'left';
  assert (select closed from spaces where id = e);
  assert not exists (select 1 from notifications where recipient_id = m and sent_at is null and kind in ('partner_wrote', 'revealed')), 'aviso pendente ficou';
  perform tests.as_user(m);
  select * into x from diary_days(p_space => e);
  assert x.partner_deleted, 'partner_deleted devia ser true';
  assert x.partner_text is null and not x.partner_wrote;
  assert x.my_text = 'texto da M';
  perform tests.as_admin();
  select count(*) into n from moments where space_id = e and author_id = r; assert n = 0, 'momentos de R ficaram';
  select count(*) into n from moments where space_id = e and author_id = m; assert n = 1, 'momentos de M desapareceram';
  -- quem não é membro não sai
  perform tests.as_service();
  perform tests.throws(format('select leave_space_db(%L, %L)', gen_random_uuid(), e), 'no_space');
  perform tests.as_admin();
end $$;

-- sair_limpa_icone_foto
do $$
declare r uuid := tests.make_user('r42@t', 'R'); m uuid := tests.make_user('m42@t', 'M', 'she');
  e uuid := tests.casal4(r, m);
begin
  update spaces set icon_photo = e::text || '/' || r::text || '/a.jpg' where id = e;
  perform tests.as_service(); perform leave_space_db(r, e); perform tests.as_admin();
  assert (select icon_photo from spaces where id = e) is null;
  -- ícone da M fica
  r := tests.make_user('r42b@t', 'R2'); m := tests.make_user('m42b@t', 'M2', 'she'); e := tests.casal4(r, m);
  update spaces set icon_photo = e::text || '/' || m::text || '/a.jpg' where id = e;
  perform tests.as_service(); perform leave_space_db(r, e); perform tests.as_admin();
  assert (select icon_photo from spaces where id = e) is not null;
end $$;

-- fechado_nao_escreve (M ainda cria momentos)
do $$
declare r uuid := tests.make_user('r43@t', 'R'); m uuid := tests.make_user('m43@t', 'M', 'she');
  e uuid := tests.casal4(r, m); n int;
begin
  perform tests.as_service(); perform leave_space_db(r, e);
  perform tests.as_user(m);
  perform tests.throws(format('select write_diary(%L, %L)', tests.hoje4(), 'x'), 'space_closed');
  insert into moments (space_id, author_id, title, day) values (e, m, 'depois', tests.hoje4());
  select count(*) into n from moments where author_id = m; assert n = 1;
  perform tests.as_admin();
end $$;

-- fechado_nao_aceita_convite + conta apagada não reabre
do $$
declare r uuid := tests.make_user('r44@t', 'R'); m uuid := tests.make_user('m44@t', 'M', 'she');
  x uuid := tests.make_user('x44@t', 'X'); e uuid := tests.casal4(r, m); cod text;
begin
  select code into cod from spaces where id = e;
  perform tests.as_service(); perform leave_space_db(r, e);
  perform tests.as_user(x);
  perform tests.throws(format('select tests.join_space_code(%L)', cod), 'invalid_code');
  perform tests.as_admin();
  delete from auth.users where id = r;
  perform tests.as_user(x);
  perform tests.throws(format('select tests.join_space_code(%L)', cod), 'invalid_code');
  perform tests.as_admin();
end $$;

-- cliente_nao_chama
do $$
declare r uuid := tests.make_user('r45@t', 'R'); m uuid := tests.make_user('m45@t', 'M', 'she');
  e uuid := tests.casal4(r, m);
begin
  perform tests.as_user(r);
  perform tests.throws(format('select leave_space_db(%L, %L)', r, e), 'permission denied%');
  perform tests.throws('select create_reminders(now())', 'permission denied%');
  perform tests.as_admin();
end $$;

-- novo_espaco_arquiva
do $$
declare r uuid := tests.make_user('r46@t', 'R'); m uuid := tests.make_user('m46@t', 'M', 'she');
  e uuid := tests.casal4(r, m); novo spaces; n int;
begin
  perform tests.as_user(m); perform write_diary(tests.hoje4(), 'da M');
  perform tests.as_service(); perform leave_space_db(r, e);
  perform tests.as_user(m); novo := create_space();
  assert novo.id <> e;
  perform tests.as_admin();
  assert (select status from members where space_id = e and user_id = m) = 'archived';
  perform tests.as_user(m);
  select count(*) into n from diary_days(p_space => e);
  assert n = 1, 'arquivo devia continuar legível';
  perform tests.as_admin();
end $$;

-- sair_nao_apaga_avisos_de_outro_espaco
do $$
declare r uuid := tests.make_user('r47@t', 'R'); m uuid := tests.make_user('m47@t', 'M', 'she');
  n uuid := tests.make_user('n47@t', 'N'); e uuid := tests.casal4(r, m); e2 uuid; cod text;
begin
  perform tests.as_service(); perform leave_space_db(m, e);
  perform tests.as_user(m); e2 := (create_space()).id;
  perform tests.as_admin(); select code into cod from spaces where id = e2;
  perform tests.as_user(n); perform tests.join_space_code(cod);
  perform tests.as_admin();
  delete from notifications;
  insert into notifications (recipient_id, kind) values (m, 'partner_wrote');  -- vem de N, no espaço novo
  perform tests.as_service(); perform leave_space_db(r, e); perform tests.as_admin();
  assert exists (select 1 from notifications where recipient_id = m and kind = 'partner_wrote' and sent_at is null), 'aviso do espaço novo foi apagado';
end $$;
