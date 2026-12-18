-- Robustez dos avisos (push) e das fotos.

-- 1. Só tokens Expo válidos (um token malformado fazia o Expo recusar o lote inteiro).
delete from devices where token !~ '^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$';
alter table devices
  add constraint devices_expo_token check (token ~ '^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$');

-- 2. Tentativas de envio: ao fim de 5 o aviso desiste (sent_at + error).
alter table notifications add column attempts int not null default 0;

-- 3. Fotos só em {espaco}/{utilizador}/ficheiro (sem subpastas), para a limpeza ao sair apanhar tudo.
drop policy photos_create on storage.objects;
drop policy photos_update on storage.objects;
create policy photos_create on storage.objects for insert to authenticated
  with check (bucket_id = 'photos'
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[2] = auth.uid()::text
    and space_folder(name) = my_space());
create policy photos_update on storage.objects for update to authenticated
  using (bucket_id = 'photos'
    and (storage.foldername(name))[2] = auth.uid()::text
    and space_folder(name) = my_space())
  with check (bucket_id = 'photos'
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[2] = auth.uid()::text
    and space_folder(name) = my_space());
