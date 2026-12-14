-- pg_net: do esquema `public` para `extensions` (aviso do Supabase).
--
-- Está numa migração só sua, separada da afinação (`20261214000200_tuning.sql`), por duas razões:
-- se falhar, não desfaz as correções de segurança dessa migração (cada migração é uma transação);
-- e aplica-se e verifica-se sozinha, com as verificações do fim deste ficheiro.
--
-- `pg_net` não aceita `alter extension ... set schema`, por isso apaga-se e volta a criar-se. As
-- funções continuam no esquema `net` (é a própria extensão que o cria), por isso as tarefas do
-- pg_cron, que chamam `net.http_post`, continuam a funcionar sem serem tocadas.
--
-- Ao apagar a extensão perdem-se os pedidos que estivessem na fila (`net.http_request_queue`) e as
-- respostas guardadas (`net._http_response`). Aqui não faz mal: os pedidos são só as chamadas das
-- duas tarefas agendadas, que se repetem sozinhas (`send-notifications` a cada minuto,
-- `cleanup-photos` todos os dias), e ninguém lê as respostas.
--
-- Só atua onde o pg_net JÁ está instalado: nunca o instala onde não estava (testes locais, ou um
-- projeto em que a extensão esteja disponível mas desligada). Se já estiver em `extensions`, não
-- faz nada.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_net') then
    if exists (
      select 1 from pg_extension x join pg_namespace n on n.oid = x.extnamespace
      where x.extname = 'pg_net' and n.nspname <> 'extensions'
    ) then
      drop extension pg_net;
    end if;
    create schema if not exists extensions;
    create extension if not exists pg_net with schema extensions;
  end if;
end $$;

-- Verificações a fazer no projeto real --------------------------------------------------------------
--
-- Antes de aplicar, guardar a versão instalada:
--
--   select extversion from pg_extension where extname = 'pg_net';
--
-- Depois de aplicar:
--
--   1. A mesma consulta outra vez: a extensão tem de existir e comparar a versão com a de antes
--      (ao recriar, fica a versão por omissão do servidor; se mudou, anotar).
--
--   2. O papel `postgres` (dono das tarefas do pg_cron) continua a poder usar o `net`. Têm de dar
--      as duas `true`:
--
--        select has_schema_privilege('postgres', 'net', 'usage'),
--               has_function_privilege('postgres',
--                 'net.http_post(text,jsonb,jsonb,jsonb,integer)', 'execute');
--
--      Se a assinatura for outra nesta versão (a consulta dá erro "function ... does not exist"),
--      procurar a função e repetir com a assinatura certa:
--
--        select p.oid::regprocedure from pg_proc p
--        where p.pronamespace = 'net'::regnamespace and p.proname = 'http_post';
--        -- ou: select to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)');  (null = não é esta)
--
--   3. Passados cerca de 2 minutos, as tarefas agendadas continuam a correr e a chegar às funções:
--
--        select status, return_message from cron.job_run_details order by start_time desc limit 5;
--        -- tem de mostrar `succeeded`
--
--        select id, status_code, created from net._http_response order by created desc limit 5;
--        -- tem de mostrar 200
