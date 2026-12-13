-- Robustez: tokens Expo, tentativas, fotos sem subpastas.

do $$
declare r uuid := tests.utilizador('r60@t', 'R'); e espacos;
begin
  perform tests.como(r); e := criar_espaco();
  -- token_invalido / token_valido
  perform tests.erro($q$select registar_dispositivo('lixo', 'ios')$q$, 'token_invalido');
  perform registar_dispositivo('ExponentPushToken[abc-123]', 'ios');
  perform registar_dispositivo('ExpoPushToken[def]', 'android');
  perform tests.como_admin();
  -- a regra da tabela continua lá, para quem escreve com a chave de serviço
  perform tests.erro(format('insert into dispositivos (token, user_id, plataforma) values (%L, %L, %L)', 'lixo', r, 'ios'),
    '%dispositivos_token_expo%');
  perform tests.como(r);
  -- fotos: caminho plano ok, aninhado negado (insert e update)
  insert into storage.objects (bucket_id, name) values ('fotos', e.id || '/' || r || '/a.jpg');
  perform tests.erro(format('insert into storage.objects (bucket_id, name) values (''fotos'', %L)', e.id || '/' || r || '/x/y.jpg'),
    '%row-level security%');
  perform tests.erro(format('update storage.objects set name = %L where name = %L', e.id || '/' || r || '/x/y.jpg', e.id || '/' || r || '/a.jpg'),
    '%row-level security%');
  perform tests.como_admin();
  -- tentativas por defeito 0
  insert into avisos (para, tipo) values (r, 'lembrete');
  assert (select tentativas from avisos where para = r) = 0;
end $$;
