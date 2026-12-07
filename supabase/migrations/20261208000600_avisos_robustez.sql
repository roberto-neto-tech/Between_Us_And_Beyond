-- Robustez dos avisos (push) e das fotos.

-- 1. Só tokens Expo válidos (um token malformado fazia o Expo recusar o lote inteiro).
delete from dispositivos where token !~ '^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$';
alter table dispositivos
  add constraint dispositivos_token_expo check (token ~ '^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$');

-- 2. Tentativas de envio: ao fim de 5 o aviso desiste (enviado_em + erro).
alter table avisos add column tentativas int not null default 0;

-- 3. Fotos só em {espaco}/{utilizador}/ficheiro (sem subpastas), para a limpeza ao sair apanhar tudo.
drop policy fotos_criar on storage.objects;
drop policy fotos_alterar on storage.objects;
create policy fotos_criar on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos'
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[2] = auth.uid()::text
    and pasta_espaco(name) = meu_espaco());
create policy fotos_alterar on storage.objects for update to authenticated
  using (bucket_id = 'fotos'
    and (storage.foldername(name))[2] = auth.uid()::text
    and pasta_espaco(name) = meu_espaco())
  with check (bucket_id = 'fotos'
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[2] = auth.uid()::text
    and pasta_espaco(name) = meu_espaco());
