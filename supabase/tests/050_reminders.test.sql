-- Lembretes diários.
create function tests.casal5(p_r uuid, p_m uuid) returns uuid language plpgsql as $$
declare e spaces;
begin
  perform tests.as_user(p_r); e := create_space();
  perform tests.as_user(p_m); perform tests.join_space_code(e.code);
  perform tests.as_admin();
  return e.id;
end $$;

-- lembrete_21h (R sem entrada; M com entrada hoje; nada duplicado)
do $$
declare r uuid := tests.make_user('r50@t', 'R'); m uuid := tests.make_user('m50@t', 'M', 'she');
  e uuid := tests.casal5(r, m); agora timestamptz := '2026-12-08 21:05:00+00'; n int; a record;
begin
  insert into diary_entries (space_id, author_id, day, text) values (e, m, '2026-12-08', 'hoje');
  delete from notifications;
  perform tests.as_service();
  n := create_reminders(agora); assert n = 1, 'esperava 1, deu ' || n;
  n := create_reminders(agora); assert n = 0, 'segunda chamada devia dar 0';
  perform tests.as_admin();
  select * into a from notifications where type = 'reminder';
  assert a.recipient_id = r;
  assert a.data = jsonb_build_object('partner_name', 'M', 'partner_pronoun', 'she'), a.data::text;
  assert (select last_reminder_date from profiles where user_id = r) = '2026-12-08';
  assert (select last_reminder_date from profiles where user_id = m) is null;
end $$;

-- sem_par: dados com nulls
do $$
declare r uuid := tests.make_user('r51@t', 'R'); e uuid := tests.casal5(r, tests.make_user('m51@t', 'M'));
  s uuid := tests.make_user('s51@t', 'S'); e2 spaces; a record;
begin
  perform tests.as_user(s); e2 := create_space(); perform tests.as_admin();
  update profiles set reminder_enabled = false where user_id in (r, (select user_id from members where space_id = e and user_id <> r));
  delete from notifications;
  perform tests.as_service(); perform create_reminders('2026-12-08 21:05:00+00'); perform tests.as_admin();
  select * into a from notifications where recipient_id = s;
  assert a.data ? 'partner_name' and a.data -> 'partner_name' = 'null'::jsonb and a.data -> 'partner_pronoun' = 'null'::jsonb, a.data::text;
end $$;

-- desligado
do $$
declare r uuid := tests.make_user('r52@t', 'R'); e uuid := tests.casal5(r, tests.make_user('m52@t', 'M'));
begin
  update profiles set reminder_enabled = false;
  delete from notifications;
  perform tests.as_service();
  assert create_reminders('2026-12-08 21:05:00+00') = 0;
  perform tests.as_admin();
end $$;

-- antes_da_hora (20:59 em Lisboa = 20:59Z no inverno) e espaço fechado
do $$
declare r uuid := tests.make_user('r53@t', 'R'); m uuid := tests.make_user('m53@t', 'M', 'she');
  e uuid := tests.casal5(r, m);
begin
  update profiles set reminder_enabled = false where user_id <> r and user_id <> m;
  delete from notifications;
  perform tests.as_service();
  assert create_reminders('2026-12-08 20:59:00+00') = 0, 'antes da hora';
  perform leave_space_db(m, e);
  perform tests.as_admin();
  update profiles set reminder_enabled = true where user_id = r;
  perform tests.as_service();
  assert create_reminders('2026-12-08 21:05:00+00') = 0, 'espaço fechado não tem lembrete';
  perform tests.as_admin();
end $$;

-- fuso: Lisboa em verão, e dia local diferente do UTC
do $$
declare r uuid := tests.make_user('r54@t', 'R'); e uuid := tests.casal5(r, tests.make_user('m54@t', 'M'));
begin
  update profiles set reminder_enabled = false where user_id <> r;
  update profiles set timezone = 'Pacific/Auckland' where user_id = r;
  delete from notifications;
  perform tests.as_service();
  -- 08:30 UTC = 21:30 do mesmo dia em Auckland (NZDT, +13)
  assert create_reminders('2026-12-08 08:30:00+00') = 1, 'Auckland 21:30';
  perform tests.as_admin();
  assert (select last_reminder_date from profiles where user_id = r) = '2026-12-08';
end $$;
