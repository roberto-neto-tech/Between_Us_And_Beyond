# Base de dados: nomes antigos → nomes novos

Desde 14/12/2026 todos os nomes da base de dados da app nativa (Supabase) estão em inglês. O texto
que a pessoa vê continua em português de Portugal e não mudou: a app traduz os valores e os códigos
novos para as mesmas chaves `t()` de sempre.

As migrações foram reescritas no lugar (nunca tinham sido aplicadas com dados): os ficheiros têm os
mesmos números e nomes em inglês. Não há migrações de "rename".

Onde se faz a tradução na app:

- `mobile/src/api/mapeadores.ts`: colunas e valores guardados ↔ tipos da app (`tipos.ts`, em português).
- `mobile/src/api/erros.ts` (`codigoDaBd`): códigos de erro do backend → código da app → chave `erro_*`.
- `mobile/src/lib/avisos.ts`: `data` dos avisos (`kind`, `day`).
- `mobile/src/lib/copia.ts`: JSON de exportação (`moments[].photos`).

## Ficheiros

| Antes | Agora |
| --- | --- |
| `migrations/20261208000100_perfis_espacos.sql` | `20261208000100_profiles_spaces.sql` |
| `migrations/20261208000200_diario.sql` | `20261208000200_diary.sql` |
| `migrations/20261208000300_momentos.sql` | `20261208000300_moments.sql` |
| `migrations/20261208000400_saida_lembretes.sql` | `20261208000400_leave_reminders.sql` |
| `migrations/20261208000500_agendamento.sql` | `20261208000500_scheduling.sql` |
| `migrations/20261208000600_avisos_robustez.sql` | `20261208000600_notifications_robustness.sql` |
| `migrations/20261213000700_fotos_de_quem_saiu.sql` | `20261213000700_photos_of_leavers.sql` |
| `migrations/20261213000800_privacidade_saida.sql` | `20261213000800_leave_privacy.sql` |
| `migrations/20261213000900_revisao_final.sql` | `20261213000900_final_review.sql` |
| `migrations/20261213001000_codigo_sem_fila.sql` | `20261213001000_code_without_queue.sql` |
| `tests/010_espacos.test.sql` | `010_spaces.test.sql` |
| `tests/020_diario.test.sql` | `020_diary.test.sql` |
| `tests/030_momentos.test.sql` | `030_moments.test.sql` |
| `tests/040_saida.test.sql` | `040_leave.test.sql` |
| `tests/050_lembretes.test.sql` | `050_reminders.test.sql` |
| `tests/060_avisos.test.sql` | `060_notifications.test.sql` |
| `tests/070_fotos_saida.test.sql` | `070_photos_leave.test.sql` |
| `tests/080_privacidade_saida.test.sql` | `080_leave_privacy.test.sql` |
| `tests/090_revisao_final.test.sql` | `090_final_review.test.sql` |
| `tests/100_codigo_sem_fila.test.sql` | `100_code_without_queue.test.sql` |

## Tabelas e colunas

Colunas que já estavam em inglês (`id`, `user_id`, `token`, `extra`) não mudaram.

| Tabela antiga | Tabela nova | Colunas (antiga → nova) |
| --- | --- | --- |
| `perfis` | `profiles` | `nome` → `name`, `tratamento` → `pronoun`, `fuso` → `timezone`, `lembrete_ativo` → `reminder_enabled`, `lembrete_hora` → `reminder_time`, `ultimo_lembrete` → `last_reminder_date`, `criado_em` → `created_at` |
| `espacos` | `spaces` | `codigo` → `code`, `inicio_relacao` → `relationship_start`, `plano` → `plan`, `fechado` → `closed`, `nome` → `name`, `icone_emoji` → `icon_emoji`, `icone_cor` → `icon_color`, `icone_foto` → `icon_photo`, `criado_em` → `created_at` |
| `membros` | `members` | `espaco_id` → `space_id`, `estado` → `status`, `entrou_em` → `joined_at` |
| `dispositivos` | `devices` | `plataforma` → `platform`, `atualizado_em` → `updated_at` |
| `diario` | `diary_entries` | `espaco_id` → `space_id`, `autor_id` → `author_id`, `dia` → `day`, `texto` → `body`, `apagado` → `deleted`, `sempre_visivel` → `always_visible`, `criado_em` → `created_at`, `atualizado_em` → `updated_at` |
| `avisos` | `notifications` | `para` → `recipient_id`, `de` → `subject_id`, `tipo` → `kind`, `dados` → `data`, `criado_em` → `created_at`, `enviado_em` → `sent_at`, `erro` → `error`, `tentativas` → `attempts` |
| `momentos` | `moments` | `espaco_id` → `space_id`, `autor_id` → `author_id`, `titulo` → `title`, `dia` → `day`, `categoria` → `category`, `local` → `location`, `texto` → `body`, `fotos` → `photos`, `legado_id` → `legacy_id`, `criado_em` → `created_at`, `atualizado_em` → `updated_at` |
| `tentativas_codigo` | `code_attempts` | `em` → `attempted_at` |

O texto do diário e dos momentos chama-se `body` e o tipo do aviso `kind`, para não se confundirem
com o tipo SQL `text` nem com a palavra `type`.

**Atenção a `name` nas políticas do armazenamento.** `profiles.name` e `spaces.name` têm o mesmo
nome que `storage.objects.name`. Numa política de `storage.objects`, um `name` solto dentro de uma
subconsulta que leia `profiles` ou `spaces` passa a ser o da tabela da subconsulta, e não o do
ficheiro, sem dar erro. Qualquer política nova do armazenamento tem de o qualificar (`objects.name`)
dentro das subconsultas.

## Índices, constraints, sequência, políticas e triggers

| Antes | Agora |
| --- | --- |
| `membros_um_ativo_por_utilizador` | `members_one_active_per_user` |
| `membros_user_idx` | `members_user_idx` |
| `dispositivos_user_idx` | `devices_user_idx` |
| `diario_espaco_dia_idx` | `diary_entries_space_day_idx` |
| `avisos_por_enviar_idx` | `notifications_pending_idx` |
| `avisos_de_idx` | `notifications_subject_idx` |
| `momentos_espaco_dia_idx` | `moments_space_day_idx` |
| `tentativas_codigo_user_idx` | `code_attempts_user_idx` |
| `dispositivos_token_expo` (check) | `devices_expo_token` |
| `avisos_id_seq` (sequência) | `notifications_id_seq` |
| `perfis_ler`, `perfis_atualizar` | `profiles_read`, `profiles_update` |
| `espacos_ler`, `espacos_atualizar` | `spaces_read`, `spaces_update` |
| `membros_ler` | `members_read` |
| `dispositivos_meus` | `devices_own` |
| `momentos_ler`, `momentos_criar`, `momentos_editar`, `momentos_apagar` | `moments_read`, `moments_create`, `moments_update`, `moments_delete` |
| `fotos_ler`, `fotos_criar`, `fotos_alterar`, `fotos_apagar` (em `storage.objects`) | `photos_read`, `photos_create`, `photos_update`, `photos_delete` |
| trigger `momentos_fotos_validas` | `moments_valid_photos` |
| trigger `avisos_antes_de_inserir` | `notifications_before_insert` |
| trigger `membros_depois_de_sair` | `members_after_leave` |
| trigger `perfis_antes_de_apagar` | `profiles_before_delete` |

## Funções SQL / RPC e parâmetros

| Antes | Agora |
| --- | --- |
| `meu_espaco()` | `my_space()` |
| `sou_membro(p_espaco)` | `private.is_member(p_space)` |
| `par_de(p_espaco, p_user)` | `private.partner_of(p_space, p_user)` |
| `guardar_perfil(p_nome, p_tratamento, p_fuso)` | `save_profile(p_name, p_pronoun, p_timezone)` |
| `gerar_codigo_espaco()` | `generate_space_code()` |
| `criar_espaco()` | `create_space()` |
| `entrar_espaco(p_codigo)` | `join_space(p_code)` |
| `entrar_com_codigo(p_codigo)` → `{espaco}` ou `{erro}` | `join_with_code(p_code)` → `{space}` ou `{error}` |
| `escrever_diario(p_dia, p_texto)` | `write_diary(p_day, p_text)` |
| `dias_diario(p_espaco, p_antes, p_limite, p_procura)` → `dia, meu_texto, par_escreveu, par_texto, par_apagado` | `diary_days(p_space, p_before, p_limit, p_search)` → `day, my_text, partner_wrote, partner_text, partner_deleted` |
| `estatisticas_diario(p_espaco)` → `dias_juntos` | `diary_stats(p_space)` → `days_together` |
| `momentos_antes_de_gravar()` | `moments_before_save()` |
| `pasta_espaco(p_nome)` | `private.space_folder(p_name)` |
| `exportar_meus_dados()` | `export_my_data()` |
| `sair_do_espaco_bd(p_user, p_espaco)` | `leave_space_db(p_user, p_space)` |
| `criar_lembretes(p_agora)` | `create_reminders(p_now)` |
| `foto_legivel(p_nome)` | `private.photo_readable(p_name)` |
| `fotos_orfas(p_limite)` | `orphan_photos(p_limit)` |
| `avisos_antes_de_inserir()` | `notifications_before_insert()` |
| `tirar_nome_dos_avisos(p_de, p_para)` | `strip_name_from_notifications(p_subject, p_recipient)` |
| `membros_depois_de_sair()` | `members_after_leave()` |
| `perfis_antes_de_apagar()` | `profiles_before_delete()` |
| `limpeza_diaria()` → `{espacos, avisos}` | `daily_cleanup()` → `{spaces, notifications}` |
| `registar_dispositivo(p_token, p_plataforma)` | `register_device(p_token, p_platform)` |

As quatro funções com `private.` são auxiliares das regras (RLS) e das outras funções. Desde a migração
`20261214000200_tuning.sql` vivem no esquema `private`, que a API não expõe: não se chamam por `.rpc(`.
Todas as outras estão em `public`.

A chave do cadeado de `join_with_code` passou de `tentativas_codigo:<uid>` para `code_attempts:<uid>`.
As variáveis locais e as CTE dentro das funções também estão em inglês.

## Valores guardados

| Onde | Antes | Agora |
| --- | --- | --- |
| `members.status` | `ativo`, `arquivado`, `saiu` | `active`, `archived`, `left` |
| `profiles.pronoun` | `ele`, `ela`, `neutro` | `he`, `she`, `neutral` |
| `spaces.plan` | `gratis`, `pago` | `free`, `paid` |
| `spaces.icon_color` | `ambar`, `coral`, `rosa`, `lilas`, `azul`, `menta`, `verde`, `cinza` | `amber`, `coral`, `pink`, `lilac`, `blue`, `mint`, `green`, `grey` |
| `notifications.kind` | `par_escreveu`, `revelado`, `lembrete` | `partner_wrote`, `revealed`, `reminder` |
| `notifications.error` | `sem_dispositivo`, `desconhecido`, `expo_rede` | `no_device`, `unknown`, `expo_network` (`expo_<status>` e os códigos do Expo ficam iguais) |
| `devices.platform` | `ios`, `android`, `web` | iguais |

## Chaves JSON

| Onde | Antes | Agora |
| --- | --- | --- |
| `notifications.data` | `autor_nome`, `autor_tratamento`, `par_nome`, `par_tratamento`, `dia` | `author_name`, `author_pronoun`, `partner_name`, `partner_pronoun`, `day` |
| `data` do aviso no telemóvel (push) | `{tipo, dia}` | `{kind, day}` |
| `export_my_data()` | `perfil {nome, tratamento}` | `profile {name, pronoun}` |
| | `diario [{espaco_id, dia, texto}]` | `diary [{space_id, day, body}]` |
| | `momentos [{id, espaco_id, titulo, dia, categoria, local, texto, fotos, extra}]` | `moments [{id, space_id, title, day, category, location, body, photos, extra}]` |
| corpo de `delete-account` | `apple_codigo` | `apple_code` |
| resposta de `delete-account` | `apple`: `revogado`, `sem_codigo`, `sem_configuracao`, `falhou` | `apple`: `revoked`, `no_code`, `not_configured`, `failed` |
| resposta de `send-notifications` | `{ok, enviados}` | `{ok, sent}` |
| resposta de `cleanup-photos` | `{ok, apagadas, espacos, avisos}` | `{ok, deleted, spaces, notifications}` |
| erro das funções | `{erro: código}` | `{error: código}` |

O ZIP da cópia continua com os mesmos nomes de ficheiros (`dados.json`, `fotos/<nome>.jpg`); só as
chaves dentro de `dados.json` mudaram, porque são as de `export_my_data()`.

## Códigos de erro

A coluna da direita é o código que a app continua a usar por dentro (`ErroApp.codigo`) e que dá a
chave `erro_<código>` dos textos. Códigos sem chave própria mostram o texto genérico, como antes.

| Antes | Agora (backend) | Código na app |
| --- | --- | --- |
| `sem_sessao` | `no_session` | `sem_sessao` |
| `sem_perfil` | `no_profile` | `sem_perfil` |
| `sem_espaco` | `no_space` | `sem_espaco` |
| `fuso_invalido` | `invalid_timezone` | `fuso_invalido` |
| `ja_tem_par` | `already_paired` | `ja_tem_par` |
| `codigo_invalido` | `invalid_code` | `codigo_invalido` |
| `proprio_espaco` | `own_space` | `proprio_espaco` |
| `espaco_cheio` | `space_full` | `espaco_cheio` |
| `espaco_fechado` | `space_closed` | `espaco_fechado` |
| `demasiadas_tentativas` | `too_many_attempts` | `demasiadas_tentativas` |
| `dia_fora_do_limite` | `day_out_of_range` | `dia_fora_do_limite` |
| `texto_vazio` | `empty_text` | `texto_vazio` |
| `texto_longo` | `text_too_long` | `texto_longo` |
| `foto_invalida` | `invalid_photo` | `foto_invalida` |
| `token_invalido` | `invalid_token` | `token_invalido` |
| `plataforma_invalida` | `invalid_platform` | `plataforma_invalida` |
| `falhou` (funções) | `failed` | `falhou` |
| `metodo` (funções, 405) | `method` | (genérico) |
| `sem_permissao` (funções do cron, 401) | `unauthorized` | (genérico) |
| `fotos` (`cleanup-photos`, 500) | `photos` | (genérico) |

## Bucket, tarefas, segredos e funções Edge

| O quê | Antes | Agora |
| --- | --- | --- |
| Bucket do Storage | `fotos` | `photos` |
| Tarefas `pg_cron` | `enviar-avisos`, `limpar-fotos` | `send-notifications`, `cleanup-photos` |
| Segredos do vault | `url_funcoes`, `segredo_cron`, `chave_servico` (já sem uso) | `functions_url`, `cron_secret`, `service_key` (já sem uso) |
| Variável das funções | `CRON_SEGREDO` | `CRON_SECRET` |
| Cabeçalho do cron | `x-cron-segredo` | `x-cron-secret` |
| Funções Edge (pastas e nomes) | `apagar-conta`, `enviar-avisos`, `limpar-fotos`, `sair-do-espaco` | `delete-account`, `send-notifications`, `cleanup-photos`, `leave-space` |

`supabase/config.toml` tem as mesmas regras de `verify_jwt` com os nomes novos (`false` nas duas do
cron, `true` nas duas chamadas pela app). As variáveis `APPLE_*` já estavam em inglês.

## Auxiliares dos testes SQL (`supabase/tests/helpers.sql`)

| Antes | Agora |
| --- | --- |
| `tests.como(uid)` | `tests.as_user(uid)` |
| `tests.como_admin()` | `tests.as_admin()` |
| `tests.como_servico()` | `tests.as_service()` |
| `tests.erro(sql, padrao)` | `tests.throws(sql, padrao)` |
| `tests.utilizador(p_email, p_nome, p_tratamento)` | `tests.make_user(p_email, p_name, p_pronoun)` |
| `tests.entrar(p_codigo)` | `tests.join_space_code(p_code)` |
| `tests.hoje()` | `tests.today()` |
| `tests.momento(…)`, `tests.perfis_de_outros(…)` | `tests.make_moment(…)`, `tests.others_profiles(…)` |

## Perguntas, objetivos e cápsulas (desde 18/12/2026)

Nomes novos, já em inglês de origem (não há nomes antigos). Esta secção cresce com as migrações dos
objetivos e contagens e das cápsulas do tempo.

### Perguntas às cegas (`20261218000100_questions.sql`, testes em `130_questions.test.sql`)

| O quê | Nome | Notas |
| --- | --- | --- |
| Tabela | `questions` | `deck`, `body`, `position`, `publish_on`, `active`, `space_id`, `author_id`, `created_at`. Globais (`space_id` nulo) mudam só no painel; nossas com `deck = 'custom'` |
| Tabela | `question_answers` | `space_id`, `question_id`, `author_id`, `body`, `created_at`, `updated_at`. Sem políticas: só as funções lhe chegam |
| Índices | `questions_deck_position_idx`, `questions_space_idx`, `questions_author_idx`, `question_answers_question_idx`, `question_answers_author_idx` | |
| Políticas | `questions_read`, `questions_create`, `questions_delete` | Sem update para a app |
| Trigger | `questions_reject_closed_space` | Só nas `custom` |
| Funções (RPC) | `answer_question(p_question, p_text)` | Grava a minha resposta e cria o aviso |
| | `question_answers_list(p_space)` → `question_id, deck, question_body, question_active, my_answer, my_updated_at, partner_answered, partner_answer, partner_updated_at` | `partner_answer` só vem se eu já respondi |
| | `nos_summary()` → `questions_waiting, goals_done, goals_total, capsules_to_open` | Só números; `capsules_to_open` a zero até à migração das cápsulas (abaixo) |
| Auxiliares (`private`) | `private.publish_cutoff()`, `private.question_visible(p_question)`, `private.question_has_answers(p_question)`, `private.reject_closed_space()` | Não se chamam por `.rpc(` |

| Onde | Valores e chaves |
| --- | --- |
| `questions.deck` | `fun`, `romantic`, `deep`, `future`, `travel`, `proust`, `daily`, `custom` |
| `notifications.kind` | mais `partner_answered`, `answers_revealed` |
| `notifications.data` (tipos novos) | `author_name`, `author_pronoun`, `question_id` (nunca a pergunta nem a resposta) |
| `export_my_data()` | mais `question_answers [{question_id, deck, question, body, created_at, updated_at}]` e `custom_questions [{id, space_id, body, created_at}]` |
| Códigos de erro | `question_not_found` (novo); `no_space`, `space_closed`, `empty_text`, `text_too_long` como no diário (aqui o limite é 1000) |

A regra "o servidor mostra as perguntas com `publish_on` até amanhã (UTC)" está escrita num só
sítio, `private.publish_cutoff()`. `question_answers.question_id` não tem `on delete` (NO ACTION) em
vez do `restrict` do desenho, para a limpeza diária poder apagar um espaço com respostas.

### Objetivos e contagens (`20261218000300_goals_countdowns.sql`, testes em `150_goals_countdowns.test.sql`)

| O quê | Nome | Notas |
| --- | --- | --- |
| Tabela | `goals` | `space_id`, `author_id`, `title`, `category`, `note`, `target_date`, `done_at`, `done_by`, `created_at`, `updated_at`. A app edita só `title`, `category`, `note`, `target_date`, `done_at` |
| Tabela | `countdowns` | `space_id`, `author_id`, `title`, `day`, `emoji`, `yearly`, `created_at`, `updated_at`. A app edita só `title`, `day`, `emoji`, `yearly` |
| Índices | `goals_space_idx`, `goals_author_idx`, `goals_done_by_idx`, `countdowns_space_idx`, `countdowns_author_idx` | |
| Políticas | `goals_read`, `goals_create`, `goals_update`, `goals_delete`, `countdowns_read`, `countdowns_create`, `countdowns_update`, `countdowns_delete` | Os dois leem e editam; só quem criou apaga |
| Triggers | `goals_before_save`, `countdowns_before_save` | `updated_at`; em `goals` também `done_by` (quem cumpriu), que a app nunca escreve |
| | `goals_reject_closed_space`, `countdowns_reject_closed_space` | `space_closed` ao criar ou editar num espaço fechado |
| Funções (RPC) | `nos_summary()` | `goals_done` e `goals_total` passam a contar os objetivos do meu espaço |
| Auxiliares (`private`) | `private.goals_before_save()`, `private.countdowns_before_save()` | Funções dos triggers |

| Onde | Valores e chaves |
| --- | --- |
| `goals.category` | `travel`, `milestones`, `dates`, `home`, `other` (por omissão) |
| Limites | objetivo: título 1–120 (depois de `btrim`), nota ≤ 1000; contagem: título 1–60 (depois de `btrim`), emoji ≤ 16 |
| `export_my_data()` | mais `goals [{id, space_id, title, category, note, target_date, done_at, created_at}]` e `countdowns [{id, space_id, title, day, emoji, yearly}]` (só os que criei) |
| Códigos de erro | `space_closed` (trigger); os limites vêm como erro de `check constraint` do Postgres |

Não há funções para criar, editar ou apagar: a app escreve nas tabelas (`.from('goals')`,
`.from('countdowns')`). Ao sair de um espaço, o que criei sai comigo e o que cumpri do par fica
cumprido com `done_by` nulo.

### Cápsulas do tempo (`20261218000400_time_capsules.sql`, testes em `160_time_capsules.test.sql`)

| O quê | Nome | Notas |
| --- | --- | --- |
| Tabela | `time_capsules` | `space_id`, `author_id`, `recipient_id`, `title`, `body`, `open_on`, `opened_at`, `ready_notified_at`, `created_at`, `updated_at`. Sem políticas nem permissões para a app: só as funções lhe chegam |
| Índices | `time_capsules_space_idx`, `time_capsules_author_idx`, `time_capsules_recipient_idx`, `time_capsules_pending_notice_idx` | O último é parcial: `(open_on)` das que estão por abrir e por avisar |
| Funções (RPC) | `write_capsule(p_title, p_body, p_open_on)` → `uuid` | Para o par ativo no meu espaço |
| | `update_capsule(p_id, p_title, p_body, p_open_on)` | Só quem escreveu, no espaço ativo (um espaço anterior é só para ler), até ficar pronta para quem recebe. O intervalo da data só se verifica se a data mudar; mudar a data apaga o aviso `capsule_ready` pendente |
| | `delete_capsule(p_id)` | Só quem escreveu, no espaço ativo, enquanto ninguém a abriu (mesmo já pronta, mesmo com o espaço fechado) |
| | `capsules_list(p_space)` → `id, author_id, recipient_id, title, body, open_on, opened_at, created_at, ready, editable` | `body` só vem se a escrevi, ou se é para mim e o dia já chegou no meu fuso |
| | `open_capsule(p_id)` → as mesmas colunas | Só quem recebe, a partir do dia; a primeira vez marca `opened_at` e avisa quem escreveu |
| | `nos_summary()` | `capsules_to_open` passa a contar as que tenho para abrir |
| Função (só `service_role`) | `create_capsule_notices(p_now)` → `int` | Às 9h locais de quem recebe, no dia de abrir; chamada por `send-notifications` |
| Auxiliar (`private`) | `private.today_of(p_user)` | O dia de hoje no fuso do perfil (Lisboa se não houver) |

| Onde | Valores e chaves |
| --- | --- |
| `notifications.kind` | mais `capsule_ready`, `capsule_opened` |
| `notifications.data` (tipos novos) | `capsule_ready`: `capsule_id`; `capsule_opened`: `author_name`, `author_pronoun` de quem abriu (nunca o título nem a carta) |
| Limites | título 1–60, carta 1–5000 (depois de `btrim`); abertura de amanhã a 10 anos, no fuso de quem escreve |
| `export_my_data()` | mais `time_capsules [{id, space_id, title, body, open_on, opened_at, created_at}]` (só as que escrevi) |
| Códigos de erro | `no_partner`, `empty_title`, `title_too_long`, `open_date_out_of_range`, `capsule_locked`, `capsule_not_ready`, `not_found` (novos); `no_space`, `space_closed`, `empty_text`, `text_too_long` como no diário (aqui o limite é 5000) |

"Para abrir" (`ready`), o fecho da edição (`editable`) e o aviso das 9h seguem o fuso de quem recebe.
Ao sair de um espaço, as cápsulas que escrevi saem comigo (abertas ou não) e as que o par me escreveu
ficam com ele; os meus avisos `capsule_ready` pendentes desse espaço apagam-se. Se quem recebe apagar a
conta, `recipient_id` fica nulo (`on delete set null`): a carta continua na lista e na cópia de quem a
escreveu, sem `ready`, sem `editable` e sem aviso.

## O que ficou em português, de propósito

- Todo o texto visível (`mobile/src/textos`), os textos dos avisos e as mensagens dos scripts.
- Identificadores TypeScript/JavaScript, nomes de ficheiros em `mobile/src` e
  `supabase/functions/_shared`, comentários e mensagens dos `assert` nos testes.
- Os tipos e valores da app (`Perfil.tratamento = 'ele' | 'ela' | 'neutro'`, `Espaco.plano`,
  `Membro.estado`, as chaves de `CORES_ICONE`): são traduzidos em `mapeadores.ts`.
- Os nomes das coleções e dos campos da app antiga lidos pela migração (`db/diario`, `db/momentos`,
  `titulo`, `data`, `fotos`, …): são os da cópia de segurança, não os da base de dados nova.
