-- Permissões explícitas para a chave de serviço (service_role).
--
-- Nos projetos Supabase novos, as tabelas que as migrações criam em `public` já não ficam com
-- select/insert/update/delete para anon, authenticated e service_role, e as sequências não ficam
-- com nada. As migrações anteriores só davam permissões a `authenticated`, por isso a função
-- `send-notifications` falhava com "permission denied for table notifications" (42501).
--
-- A chave de serviço é a chave de confiança do servidor (ignora a RLS e nunca sai para a app). Usam-na:
--   - as funções Edge: `send-notifications` (notifications, devices), `leave-space` e
--     `delete-account` (members);
--   - o script de migração dos dados antigos, `scripts/migracao` (lê members e spaces, escreve
--     diary_entries e moments).
-- Fica com as quatro operações nas oito tabelas, para não voltar a faltar uma ao primeiro uso novo.
-- Sem truncate, references nem trigger: nada disso é preciso.
--
-- anon e authenticated ficam exatamente como estavam: nada de novo para eles aqui.
-- O execute das funções já está escrito, uma a uma, nas migrações anteriores.
-- Uma tabela ou sequência nova tem de trazer as suas permissões na própria migração.

grant select, insert, update, delete on
  profiles, spaces, members, devices, diary_entries, moments, notifications, code_attempts
  to service_role;

grant usage, select on sequence notifications_id_seq, code_attempts_id_seq to service_role;
