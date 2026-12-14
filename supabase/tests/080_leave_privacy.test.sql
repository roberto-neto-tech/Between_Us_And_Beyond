-- Privacidade ao sair e ao apagar a conta: perfil do ex-par, nomes nos avisos, limpeza diária.

create function tests.casal8(p_r uuid, p_m uuid) returns uuid language plpgsql as $$
declare e spaces;
begin
  perform tests.as_user(p_r); e := create_space();
  perform tests.as_user(p_m); perform tests.join_space_code(e.code);
  perform tests.as_admin();
  return e.id;
end $$;

create function tests.hoje8() returns date language sql as
$$ select (now() at time zone 'Europe/Lisbon')::date $$;

-- Quantos perfis (além do próprio) a conta `p_quem` consegue ler.
create function tests.others_profiles(p_quem uuid) returns int language plpgsql as $$
declare n int;
begin
  perform tests.as_user(p_quem);
  select count(*) into n from profiles where user_id <> p_quem;
  perform tests.as_admin();
  return n;
end $$;

-- perfil_do_par_le_se_enquanto_os_dois_sao_membros
do $$
declare r uuid := tests.make_user('r80@t', 'R'); m uuid := tests.make_user('m80@t', 'M', 'she');
  x uuid := tests.make_user('x80@t', 'X'); e uuid := tests.casal8(r, m); n int;
begin
  assert tests.others_profiles(r) = 1, 'R devia ler o perfil da M';
  assert tests.others_profiles(m) = 1, 'M devia ler o perfil do R';
  assert tests.others_profiles(x) = 0, 'X leu perfis alheios';
  -- arquivado ainda é membro: continua a ler-se
  update members set status = 'archived' where space_id = e;
  assert tests.others_profiles(r) = 1 and tests.others_profiles(m) = 1, 'arquivado devia continuar a ler';
  update members set status = 'active' where space_id = e;
  -- R sai: M deixa de ler o perfil de R, e R o de M
  perform tests.as_service(); perform leave_space_db(r, e); perform tests.as_admin();
  assert tests.others_profiles(m) = 0, 'M ainda lê o perfil de quem saiu';
  assert tests.others_profiles(r) = 0, 'R (que saiu) ainda lê o perfil da M';
  -- cada um continua a ler o seu
  perform tests.as_user(r); select count(*) into n from profiles where user_id = r; assert n = 1, 'R não lê o próprio perfil';
  perform tests.as_user(m); select count(*) into n from profiles where user_id = m; assert n = 1, 'M não lê o próprio perfil';
  perform tests.as_admin();
end $$;

-- avisos_guardam_de_quem_falam
do $$
declare r uuid := tests.make_user('r81@t', 'Rui'); m uuid := tests.make_user('m81@t', 'Mia', 'she');
  e uuid := tests.casal8(r, m); a notifications;
begin
  perform tests.as_user(m); perform write_diary(tests.hoje8(), 'texto da Mia');
  perform tests.as_admin();
  select * into a from notifications where recipient_id = r and kind = 'partner_wrote';
  assert a.subject_id = m, 'partner_wrote devia apontar para quem escreveu';
  assert a.data ->> 'author_name' = 'Mia';
  -- lembrete: fala do par de quem o recebe
  update profiles set reminder_time = '00:00', last_reminder_date = null where user_id = r;
  perform tests.as_service(); perform create_reminders(now()); perform tests.as_admin();
  select * into a from notifications where recipient_id = r and kind = 'reminder';
  assert found, 'não criou o lembrete';
  assert a.subject_id = m and a.data ->> 'partner_name' = 'Mia', 'lembrete devia apontar para o par: ' || a.data::text;
end $$;

-- sair_tira_o_nome_dos_avisos_do_par (enviados e por enviar)
do $$
declare r uuid := tests.make_user('r82@t', 'Rui'); m uuid := tests.make_user('m82@t', 'Bia', 'she');
  e uuid := tests.casal8(r, m); n int;
begin
  perform tests.as_user(m); perform write_diary(tests.hoje8(), 'texto da Bia');
  perform tests.as_user(r); perform write_diary(tests.hoje8(), 'texto do Rui');
  perform tests.as_admin();
  update profiles set reminder_time = '00:00', last_reminder_date = null where user_id = r;
  delete from diary_entries where author_id = r; -- para o lembrete de R sair
  perform tests.as_service(); perform create_reminders(now()); perform tests.as_admin();
  -- os avisos de M para R já foram enviados; o lembrete de R ainda não
  update notifications set sent_at = now() where recipient_id = r and kind <> 'reminder';
  select count(*) into n from notifications where recipient_id = r and data::text like '%Bia%';
  assert n >= 2, 'faltam avisos com o nome antes de sair: ' || n;

  perform tests.as_service(); perform leave_space_db(m, e); perform tests.as_admin();
  select count(*) into n from notifications where data::text like '%Bia%';
  assert n = 0, 'ficaram avisos com o nome de quem saiu: ' || n;
  select count(*) into n from notifications where subject_id = m;
  assert n = 0, 'ficaram avisos ligados a quem saiu';
  -- o resto do aviso mantém-se (o dia), e o lembrete por enviar fica sem nome (sai com o texto genérico)
  select count(*) into n from notifications where recipient_id = r and kind = 'reminder' and sent_at is null and not data ? 'partner_name';
  assert n = 1, 'o lembrete por enviar devia ficar, sem nome';
  -- os avisos que M recebeu continuam a ter o nome de R (R não saiu de lado nenhum)
  select count(*) into n from notifications where recipient_id = m and data ->> 'author_name' = 'Rui';
  assert n >= 1, 'o nome de quem ficou não devia ter saído';
end $$;

-- sair_de_um_espaco_nao_mexe_nos_avisos_de_outro
do $$
declare r uuid := tests.make_user('r83@t', 'Rui'); m uuid := tests.make_user('m83@t', 'Mia', 'she');
  z uuid := tests.make_user('z83@t', 'Zé'); e uuid := tests.casal8(r, m); n int;
begin
  -- um aviso antigo em que M falava a Z (de outro espaço)
  insert into notifications (recipient_id, kind, data, subject_id, sent_at) values (z, 'partner_wrote', '{"author_name":"Mia"}', m, now());
  perform tests.as_service(); perform leave_space_db(m, e); perform tests.as_admin();
  select count(*) into n from notifications where recipient_id = z and data ->> 'author_name' = 'Mia' and subject_id = m;
  assert n = 1, 'sair de um espaço mexeu nos avisos de outro';
end $$;

-- apagar_a_conta_tira_o_nome_de_todos_os_avisos
do $$
declare r uuid := tests.make_user('r84@t', 'Rui'); m uuid := tests.make_user('m84@t', 'Lia', 'she');
  z uuid := tests.make_user('z84@t', 'Zé'); e uuid := tests.casal8(r, m); n int;
begin
  perform tests.as_user(m); perform write_diary(tests.hoje8(), 'texto da Lia');
  perform tests.as_admin();
  update notifications set sent_at = now() where recipient_id = r;
  insert into notifications (recipient_id, kind, data, subject_id, sent_at) values (z, 'reminder', '{"partner_name":"Lia","partner_pronoun":"she"}', m, now());
  -- a conta é apagada sem passar por leave_space_db (o pior caso)
  delete from auth.users where id = m;
  select count(*) into n from notifications where data::text like '%Lia%';
  assert n = 0, 'ficaram avisos com o nome da conta apagada: ' || n;
  select count(*) into n from notifications where subject_id = m;
  assert n = 0, 'ficaram avisos ligados à conta apagada';
  select count(*) into n from notifications where recipient_id in (r, z);
  assert n = 2, 'os avisos dos outros não deviam ser apagados, só perder o nome';
end $$;

-- limpeza_diaria_apaga_espacos_sem_ninguem (e as marcas "Apagado"), e só esses
do $$
declare r uuid := tests.make_user('r85@t', 'R'); m uuid := tests.make_user('m85@t', 'M', 'she');
  r2 uuid := tests.make_user('r86@t', 'R2'); m2 uuid := tests.make_user('m86@t', 'M2', 'she');
  r3 uuid := tests.make_user('r87@t', 'R3'); m3 uuid := tests.make_user('m87@t', 'M3', 'she');
  s uuid := tests.make_user('s88@t', 'S');
  e uuid := tests.casal8(r, m); e2 uuid := tests.casal8(r2, m2); e3 uuid := tests.casal8(r3, m3); e4 spaces;
  j jsonb; n int;
begin
  perform tests.as_user(s); e4 := create_space(); -- espaço só com uma pessoa, à espera do par
  perform tests.as_user(r); perform write_diary(tests.hoje8(), 'texto do R');
  perform tests.as_user(m); perform write_diary(tests.hoje8(), 'texto da M');
  perform tests.as_user(r2); perform write_diary(tests.hoje8(), 'texto do R2');
  perform tests.as_admin();
  insert into moments (space_id, author_id, title, day) values (e2, m2, 'momento da M2', tests.hoje8());
  insert into storage.objects (bucket_id, name, owner) values ('photos', e || '/' || r || '/r.jpg', r);

  perform tests.as_service();
  -- e: os dois saem. e2: só um sai. e3: os dois arquivados (só para leitura).
  perform leave_space_db(r, e); perform leave_space_db(m, e);
  perform leave_space_db(r2, e2);
  perform tests.as_admin();
  update members set status = 'archived' where space_id = e3;
  select count(*) into n from diary_entries where space_id = e and deleted; assert n = 2, 'faltam as marcas "Apagado"';

  -- só o serviço pode limpar
  perform tests.as_user(r);
  perform tests.throws('select daily_cleanup()', '%permission denied%');
  perform tests.as_service();
  -- as fotos do espaço vazio são órfãs antes e depois de o espaço ser apagado
  select count(*) into n from orphan_photos(1000) where orphan_photos like e || '/%'; assert n = 1, 'a foto devia ser órfã antes';
  j := daily_cleanup();
  assert (j ->> 'spaces')::int = 1, 'devia apagar só um espaço: ' || j::text;
  select count(*) into n from orphan_photos(1000) where orphan_photos like e || '/%'; assert n = 1, 'a foto devia continuar órfã depois';
  perform tests.as_admin();

  assert not exists (select 1 from spaces where id = e), 'o espaço sem ninguém ficou';
  assert not exists (select 1 from diary_entries where space_id = e), 'ficaram marcas do diário';
  assert not exists (select 1 from members where space_id = e), 'ficaram linhas de membros';
  assert exists (select 1 from spaces where id = e2), 'apagou um espaço onde ainda está uma pessoa';
  assert exists (select 1 from moments where space_id = e2), 'apagou momentos de quem ficou';
  select count(*) into n from diary_entries where space_id = e2; assert n = 1, 'a marca de quem saiu fica enquanto o par lá estiver';
  assert exists (select 1 from spaces where id = e3), 'apagou um espaço arquivado';
  assert exists (select 1 from spaces where id = e4.id), 'apagou um espaço à espera do par';
  -- correr outra vez não faz nada
  perform tests.as_service(); j := daily_cleanup(); perform tests.as_admin();
  assert (j ->> 'spaces')::int = 0, 'a segunda corrida apagou espaços: ' || j::text;
  -- conta apagada: o último membro desaparece e o espaço vai na limpeza seguinte
  delete from auth.users where id = m2;
  perform tests.as_service(); j := daily_cleanup(); perform tests.as_admin();
  assert (j ->> 'spaces')::int = 1 and not exists (select 1 from spaces where id = e2), 'o espaço da conta apagada ficou: ' || j::text;
end $$;

-- limpeza_diaria_apaga_avisos_enviados_ha_mais_de_30_dias
do $$
declare r uuid := tests.make_user('r89@t', 'R'); j jsonb; n int;
begin
  delete from notifications;
  insert into notifications (recipient_id, kind, sent_at) values
    (r, 'reminder', now() - interval '31 days'),
    (r, 'reminder', now() - interval '29 days'),
    (r, 'reminder', null);
  insert into notifications (recipient_id, kind, sent_at, error) values (r, 'reminder', now() - interval '40 days', 'no_device');
  perform tests.as_service(); j := daily_cleanup(); perform tests.as_admin();
  assert (j ->> 'notifications')::int = 2, 'devia apagar os dois antigos: ' || j::text;
  select count(*) into n from notifications; assert n = 2, 'ficaram ' || n;
end $$;
