-- Fotos de quem saiu deixam de ser legíveis, e uma limpeza diária apaga as que ficaram órfãs.
--
-- Ao sair (ou apagar a conta) o servidor tira primeiro a pessoa do espaço e só depois apaga os
-- ficheiros dela; se esse segundo passo falhar, os ficheiros ficam no bucket. Até aqui o par que
-- ficava ainda os conseguia ler (a regra só via se o leitor era membro do espaço).

-- 1. Ler uma foto em {espaco}/{dono}/ficheiro: o dono lê sempre as suas; os outros membros do espaço
--    só enquanto o dono ainda for membro (ativo ou arquivado). O ícone do espaço
--    ({espaco}/{dono}/icone-….jpg) é um ficheiro como os outros e segue a mesma regra.
create function foto_legivel(p_nome text) returns boolean
language sql stable security definer set search_path = public as $$
  select array_length(storage.foldername(p_nome), 1) = 2
    and pasta_espaco(p_nome) is not null
    and (
      (storage.foldername(p_nome))[2] = auth.uid()::text
      or (
        sou_membro(pasta_espaco(p_nome))
        and exists (
          select 1 from membros m
          where m.espaco_id = pasta_espaco(p_nome)
            and m.user_id::text = (storage.foldername(p_nome))[2]
            and m.estado in ('ativo', 'arquivado')
        )
      )
    )
$$;
revoke execute on function foto_legivel(text) from public, anon;
grant execute on function foto_legivel(text) to authenticated;

drop policy fotos_ler on storage.objects;
create policy fotos_ler on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and coalesce(foto_legivel(name), false));

-- 2. Fotos órfãs: ficheiros em {espaco}/{dono}/ cujo dono já não é membro desse espaço (saiu, a conta
--    foi apagada ou o espaço já não existe). Só lista: quem apaga é a função `limpar-fotos`, pela API
--    do Storage (apagar a linha de storage.objects à mão deixaria o ficheiro no disco).
create function fotos_orfas(p_limite int default 1000) returns setof text
language sql stable security definer set search_path = public as $$
  select o.name from storage.objects o
  where o.bucket_id = 'fotos'
    and array_length(storage.foldername(o.name), 1) = 2
    and pasta_espaco(o.name) is not null
    and not exists (
      select 1 from membros m
      where m.espaco_id = pasta_espaco(o.name)
        and m.user_id::text = (storage.foldername(o.name))[2]
        and m.estado in ('ativo', 'arquivado')
    )
  order by o.name
  limit greatest(p_limite, 0)
$$;
revoke execute on function fotos_orfas(int) from public, anon, authenticated;
grant execute on function fotos_orfas(int) to service_role;

-- 3. Todos os dias às 03:17 UTC chama a função `limpar-fotos` (pg_cron + pg_net, com os mesmos
--    segredos do vault de `enviar-avisos`). Sem pg_cron (testes locais) não faz nada.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule(
      'limpar-fotos',
      '17 3 * * *',
      $job$
        select net.http_post(
          url := (select decrypted_secret from vault.decrypted_secrets where name = 'url_funcoes') || '/limpar-fotos',
          headers := jsonb_build_object(
            'content-type', 'application/json',
            'authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'chave_servico')
          ),
          body := '{}'::jsonb
        )
      $job$
    );
  end if;
end $$;
