-- Chama a função enviar-avisos a cada minuto (pg_cron + pg_net).
-- Segredos no vault, criados à mão no projeto: url_funcoes e chave_servico.
-- Sem pg_cron (ambiente de testes local) não faz nada.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule(
      'enviar-avisos',
      '* * * * *',
      $job$
        select net.http_post(
          url := (select decrypted_secret from vault.decrypted_secrets where name = 'url_funcoes') || '/enviar-avisos',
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
