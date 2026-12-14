-- Fotos de quem saiu deixam de ser legíveis, e uma limpeza diária apaga as que ficaram órfãs.
--
-- Ao sair (ou apagar a conta) o servidor tira primeiro a pessoa do espaço e só depois apaga os
-- ficheiros dela; se esse segundo passo falhar, os ficheiros ficam no bucket. Até aqui o par que
-- ficava ainda os conseguia ler (a regra só via se o leitor era membro do espaço).

-- 1. Ler uma foto em {espaco}/{dono}/ficheiro: o dono lê sempre as suas; os outros membros do espaço
--    só enquanto o dono ainda for membro (ativo ou arquivado). O ícone do espaço
--    ({espaco}/{dono}/icone-….jpg) é um ficheiro como os outros e segue a mesma regra.
create function photo_readable(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select array_length(storage.foldername(p_name), 1) = 2
    and space_folder(p_name) is not null
    and (
      (storage.foldername(p_name))[2] = auth.uid()::text
      or (
        is_member(space_folder(p_name))
        and exists (
          select 1 from members m
          where m.space_id = space_folder(p_name)
            and m.user_id::text = (storage.foldername(p_name))[2]
            and m.status in ('active', 'archived')
        )
      )
    )
$$;
revoke execute on function photo_readable(text) from public, anon;
grant execute on function photo_readable(text) to authenticated;

drop policy photos_read on storage.objects;
create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and coalesce(photo_readable(name), false));

-- 2. Fotos órfãs: ficheiros em {espaco}/{dono}/ cujo dono já não é membro desse espaço (saiu, a conta
--    foi apagada ou o espaço já não existe). Só lista: quem apaga é a função `cleanup-photos`, pela API
--    do Storage (apagar a linha de storage.objects à mão deixaria o ficheiro no disco).
create function orphan_photos(p_limit int default 1000) returns setof text
language sql stable security definer set search_path = public as $$
  select o.name from storage.objects o
  where o.bucket_id = 'photos'
    and array_length(storage.foldername(o.name), 1) = 2
    and space_folder(o.name) is not null
    and not exists (
      select 1 from members m
      where m.space_id = space_folder(o.name)
        and m.user_id::text = (storage.foldername(o.name))[2]
        and m.status in ('active', 'archived')
    )
  order by o.name
  limit greatest(p_limit, 0)
$$;
revoke execute on function orphan_photos(int) from public, anon, authenticated;
grant execute on function orphan_photos(int) to service_role;

-- 3. Todos os dias às 03:17 UTC chama a função `cleanup-photos` (pg_cron + pg_net, com os mesmos
--    segredos do vault de `send-notifications`). Sem pg_cron (testes locais) não faz nada.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule(
      'cleanup-photos',
      '17 3 * * *',
      $job$
        select net.http_post(
          url := (select decrypted_secret from vault.decrypted_secrets where name = 'functions_url') || '/cleanup-photos',
          headers := jsonb_build_object(
            'content-type', 'application/json',
            'authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_key')
          ),
          body := '{}'::jsonb
        )
      $job$
    );
  end if;
end $$;
