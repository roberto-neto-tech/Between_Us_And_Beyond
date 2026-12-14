-- Chama a função send-notifications a cada minuto (pg_cron + pg_net).
-- Segredos no vault, criados à mão no projeto: functions_url e service_key.
-- Sem pg_cron (ambiente de testes local) não faz nada.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule(
      'send-notifications',
      '* * * * *',
      $job$
        select net.http_post(
          url := (select decrypted_secret from vault.decrypted_secrets where name = 'functions_url') || '/send-notifications',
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
