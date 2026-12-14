-- Permissões explícitas da chave de serviço (service_role): os projetos Supabase novos já não dão
-- select/insert/update/delete por omissão às tabelas de `public`, por isso têm de vir das migrações.

-- send-notifications: lê e atualiza notifications, lê e apaga devices
do $$
declare r uuid := tests.make_user('r110@t', 'R'); m uuid := tests.make_user('m110@t', 'M', 'she');
  e spaces; n int; nid bigint;
begin
  perform tests.as_user(r); e := create_space();
  perform register_device('ExponentPushToken[r110]', 'ios');
  perform tests.as_user(m); perform tests.join_space_code(e.code);

  perform tests.as_service();
  -- a sequência também tem de estar aberta (usage)
  insert into notifications (recipient_id, kind) values (r, 'reminder') returning id into nid;
  select count(*) into n from notifications where recipient_id = r and sent_at is null;
  assert n = 1, 'o serviço devia ler o aviso pendente';
  update notifications set sent_at = now(), error = 'no_device', attempts = attempts + 1 where id = nid;
  select count(*) into n from notifications where id = nid and sent_at is not null and attempts = 1;
  assert n = 1, 'o serviço devia marcar o aviso como enviado';

  select count(*) into n from devices where user_id = r;
  assert n = 1, 'o serviço devia ler os dispositivos';
  delete from devices where token = 'ExponentPushToken[r110]';
  select count(*) into n from devices where user_id = r;
  assert n = 0, 'o serviço devia apagar o token inválido';

  -- leave-space e delete-account: leem members
  select count(*) into n from members where space_id = e.id and status = 'active';
  assert n = 2, 'o serviço devia ler os membros';
  perform tests.as_admin();
end $$;

-- script de migração (scripts/migracao): lê members e spaces, escreve diary_entries e moments
do $$
declare r uuid := tests.make_user('r111@t', 'R'); e spaces; n int;
begin
  perform tests.as_user(r); e := create_space();
  perform tests.as_service();
  select count(*) into n from spaces where id = e.id and not closed;
  assert n = 1, 'o serviço devia ler o espaço';
  insert into diary_entries (space_id, author_id, day, body) values (e.id, r, '2020-01-01', 'antigo');
  update diary_entries set body = 'antigo, corrigido' where space_id = e.id and author_id = r and day = '2020-01-01';
  select count(*) into n from diary_entries where space_id = e.id and body = 'antigo, corrigido';
  assert n = 1, 'o serviço devia escrever e ler o diário';
  insert into moments (space_id, author_id, title, day, legacy_id) values (e.id, r, 'Antigo', '2020-01-01', 'm1')
    on conflict (space_id, legacy_id) do update set title = excluded.title;
  select count(*) into n from moments where space_id = e.id and legacy_id = 'm1';
  assert n = 1, 'o serviço devia escrever e ler os momentos';
  perform tests.as_admin();
end $$;

-- todas as tabelas e sequências de `public` estão abertas ao serviço, e só o que foi pedido
do $$
declare t text; s text; p text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    foreach p in array array['select', 'insert', 'update', 'delete'] loop
      assert has_table_privilege('service_role', format('public.%I', t), p), format('service_role sem %s em %s', p, t);
    end loop;
    assert not has_table_privilege('service_role', format('public.%I', t), 'truncate'), 'truncate a mais em ' || t;
    assert not has_table_privilege('anon', format('public.%I', t), 'select, insert, update, delete'), 'anon chega a ' || t;
  end loop;
  for s in select sequencename from pg_sequences where schemaname = 'public' loop
    assert has_sequence_privilege('service_role', format('public.%I', s), 'usage'), 'service_role sem usage em ' || s;
    assert has_sequence_privilege('service_role', format('public.%I', s), 'select'), 'service_role sem select em ' || s;
    assert not has_sequence_privilege('anon', format('public.%I', s), 'usage, select, update'), 'anon chega a ' || s;
    assert not has_sequence_privilege('authenticated', format('public.%I', s), 'usage, select, update'), 'authenticated chega a ' || s;
  end loop;
end $$;

-- anon e authenticated continuam sem ler o diário nem os avisos diretamente
do $$
declare r uuid := tests.make_user('r112@t', 'R'); e spaces; t text;
begin
  perform tests.as_user(r); e := create_space();
  perform write_diary((now() at time zone 'Europe/Lisbon')::date, 'só pelas funções');
  foreach t in array array['diary_entries', 'notifications', 'code_attempts'] loop
    perform tests.throws(format('select 1 from %I limit 1', t), 'permission denied for table%');
  end loop;
  perform tests.throws(format('insert into notifications (recipient_id, kind) values (%L, %L)', r, 'reminder'),
    'permission denied for table%');

  perform tests.as_admin();
  set role anon;
  foreach t in array array['diary_entries', 'notifications', 'code_attempts', 'profiles', 'spaces', 'members', 'devices', 'moments'] loop
    perform tests.throws(format('select 1 from %I limit 1', t), 'permission denied for table%');
  end loop;
  perform tests.as_admin();
end $$;

-- nenhuma função das migrações fica aberta a anon (nem por PUBLIC); as do pgcrypto são do shim
do $$
declare f text;
begin
  select string_agg(p.oid::regprocedure::text, ', ') into f
  from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e');
  assert f is null, 'funções abertas a anon: ' || f;
end $$;
