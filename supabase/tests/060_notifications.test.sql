-- Robustez: tokens Expo, tentativas, fotos sem subpastas.

do $$
declare r uuid := tests.make_user('r60@t', 'R'); e spaces;
begin
  perform tests.as_user(r); e := create_space();
  -- invalid_token / token_valido
  perform tests.throws($q$select register_device('lixo', 'ios')$q$, 'invalid_token');
  perform register_device('ExponentPushToken[abc-123]', 'ios');
  perform register_device('ExpoPushToken[def]', 'android');
  perform tests.as_admin();
  -- a regra da tabela continua lá, para quem escreve com a chave de serviço
  perform tests.throws(format('insert into devices (token, user_id, platform) values (%L, %L, %L)', 'lixo', r, 'ios'),
    '%devices_expo_token%');
  perform tests.as_user(r);
  -- fotos: caminho plano ok, aninhado negado (insert e update)
  insert into storage.objects (bucket_id, name) values ('photos', e.id || '/' || r || '/a.jpg');
  perform tests.throws(format('insert into storage.objects (bucket_id, name) values (''photos'', %L)', e.id || '/' || r || '/x/y.jpg'),
    '%row-level security%');
  perform tests.throws(format('update storage.objects set name = %L where name = %L', e.id || '/' || r || '/x/y.jpg', e.id || '/' || r || '/a.jpg'),
    '%row-level security%');
  perform tests.as_admin();
  -- tentativas por defeito 0
  insert into notifications (recipient_id, kind) values (r, 'reminder');
  assert (select attempts from notifications where recipient_id = r) = 0;
end $$;
