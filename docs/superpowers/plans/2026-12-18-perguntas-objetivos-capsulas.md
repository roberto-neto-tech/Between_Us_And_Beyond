# Perguntas às cegas, Objetivos e contagens, Cápsulas do tempo — plano de construção

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Acrescentar à app nativa, dentro de Nós, as Perguntas às cegas (com catálogo no servidor e "pergunta de hoje"), os Objetivos e contagens e as Cápsulas do tempo, prontos para o build do TestFlight de domingo 20/12/2026.

**Architecture:** Três funcionalidades independentes, cada uma completa antes da seguinte: migração + testes da base de dados (`supabase/`), avisos em `send-notifications`, api + modo demonstração (`mobile/src/api`), ecrãs em `mobile/src/ecras` com rotas em `mobile/app/(tabs)/nos/`. O texto escondido (respostas do par, cápsulas fechadas) vive em tabelas **sem políticas**, lido só por funções `security definer`, como o diário; o resto (perguntas do catálogo, objetivos, contagens) usa RLS simples. Nós ganha o bloco "Para os dois", alimentado por `nos_summary()` (só números).

**Tech Stack:** Supabase (Postgres, RLS, pg_cron já agendado), Deno (`send-notifications`, `_shared`), Expo + Expo Router + TypeScript, Jest (`jest-expo`, `@testing-library/react-native`), verificador visual (`mobile/scripts/visual.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-18-perguntas-objetivos-capsulas-design.md` (vinculativa). Continua a valer `docs/superpowers/specs/2026-12-07-app-nativa-v1-design.md` para tudo o que esta não diz.

## Global Constraints

- O código é escrito pelo modelo **Fable** (pedido do Roberto); revisões por outro modelo.
- Texto visível sempre em **português de Portugal**, via `t()` (`mobile/src/textos/pt.ts`); erros dizem o que fazer, sem pedir desculpa; nada de culpa nem insistência ("ainda não respondeste" é proibido).
- **Não tocar** em `src/app.html`, `test/`, `backup/` nem na publicação no claude.ai.
- Nada se aplica ao projeto Supabase remoto (`hbolsyoibrzszpcizzkm`) durante a construção: isso é a Task 14, feita pelo controlador.
- Migrações novas com nomes depois de `20261214000300`: `20261218000100_questions.sql`, `20261218000200_questions_seed.sql`, `20261218000300_goals_countdowns.sql`, `20261218000400_time_capsules.sql`.
- Padrão da base de dados (como `20261214000100_service_role_grants.sql` e `20261214000200_tuning.sql`): RLS em todas as tabelas; `revoke all ... from public, anon, authenticated` e depois `grant` explícito; cada tabela nova dá `select, insert, update, delete` a `service_role` na própria migração (e `usage, select` nas sequências); auxiliares de políticas no esquema `private` com `revoke execute ... from public, anon` + `grant execute ... to authenticated`; `(select auth.uid())` nas políticas; funções `security definer set search_path = public`; erros com `raise exception '<codigo_em_ingles>'`.
- Nomes exatos: tabelas `questions`, `question_answers`, `goals`, `countdowns`, `time_capsules`; funções `answer_question`, `question_answers_list`, `write_capsule`, `update_capsule`, `delete_capsule`, `capsules_list`, `open_capsule`, `nos_summary`; tipos de aviso `partner_answered`, `answers_revealed`, `capsule_ready`, `capsule_opened`.
- Limites (spec): pergunta do catálogo ≤ 300; pergunta nossa 1–200; resposta 1–1000; objetivo: título 1–120, nota ≤ 1000; contagem: título 1–60; cápsula: título 1–60, carta 1–5000, abertura de amanhã a 10 anos (fuso de quem escreve). Todos depois de `btrim`.
- **Anti-objetivos:** o servidor nunca devolve a resposta do par antes de eu responder, nem o texto de uma cápsula fechada a quem a recebe — por nenhuma via (lista, resumo, aviso, procura); avisos nunca levam pergunta, resposta, título nem texto; ninguém apaga o que o outro criou.
- Respostas reveladas e cápsulas abertas ficam **só em memória** (nada em `AsyncStorage`).
- Ecrãs só com componentes de `mobile/src/ui/`; ícones novos em SVG no `Icone`; `cd mobile && npm run visual` sem problemas antes de cada commit de ecrã (rotas novas em `mobile/scripts/rotas-visuais.json`).
- Cada secção nova tem dados no modo demonstração (`mobile/src/api/demo.ts`, casal fictício Rita e Tiago).
- Comandos de verificação: `npm run db:test [-- <filtro>]` e `npm run fn:test` (raiz); `cd mobile && npm run typecheck && npx jest [<padrão>]`; `cd mobile && npm run visual`.
- Commits em português, um por tarefa, terminando com:

  ```
  Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01LvN732JvgFo1JTN9aug9LP
  ```

## Review Focus

1. **Datas da "pergunta de hoje" perto da meia-noite:** em Lisboa às 23:30 de 20/12 a pergunta de 21/12 já vem do servidor (UTC + 1 dia) mas o telemóvel não a mostra; à 00:05 de 21/12 aparece. Testes: Task 1 (`publicacao_ate_amanha_utc`) e Task 5 (`pergunta_de_hoje_usa_data_local`).
2. **Os dois respondem quase ao mesmo tempo:** cada um recebe exatamente um aviso e o segundo é `answers_revealed`, nunca dois `partner_answered`. Teste na Task 1 (`segundo_a_responder_revela`; `answer_question` serializa com `pg_advisory_xact_lock` por espaço+pergunta, como `write_diary`).
3. **Sair depois de respostas reveladas / cápsulas escritas:** o par fica só com o que é dele, sem erros de chave estrangeira, e a limpeza diária apaga depois o espaço vazio. Testes nas Tasks 1, 7 e 10 (`sair_*`, `limpeza_*`).
4. **Contagens em datas difíceis:** 29 de fevereiro anual num ano comum, contagem que é hoje, contagem passada não anual, aniversário automático no próprio dia. Teste na Task 8 (`contagens_datas_dificeis`).
5. **Cápsulas entre fusos:** quem escreve em Lisboa, quem recebe em Auckland — "para abrir" segue o fuso de quem recebe, a edição fecha quando fica pronta para quem recebe, e o texto nunca sai antes. Teste na Task 10 (`fuso_de_quem_recebe`).

---

## Fase 1 — Perguntas às cegas

### Task 1: Base de dados das perguntas

**Files:**
- Create: `supabase/migrations/20261218000100_questions.sql`
- Test: `supabase/tests/130_questions.test.sql`
- Modify: `docs/base-de-dados-nomes.md` (secção nova com as tabelas/funções/códigos das três funcionalidades, acrescentada também nas Tasks 7 e 10)

**Interfaces:**
- Consumes: `my_space()`, `private.is_member(uuid)`, `private.partner_of(uuid, uuid)`, `profiles.timezone`, `notifications`, `notifications_before_insert()`, `export_my_data()`, `leave_space_db(uuid, uuid)` (última definição: `20261208000400_leave_reminders.sql`).
- Produces (tabelas):
  - `questions(id uuid pk default gen_random_uuid(), deck text not null check in ('fun','romantic','deep','future','travel','proust','daily','custom'), body text not null check (char_length(btrim(body)) between 1 and 300), position int not null default 0, publish_on date, active boolean not null default true, space_id uuid → spaces on delete cascade, author_id uuid → auth.users on delete set null, created_at timestamptz not null default now())`, com `check ((deck = 'custom') = (space_id is not null))`, `check (deck <> 'custom' or (char_length(btrim(body)) <= 200 and publish_on is null))`; índices `(deck, position)`, `(space_id) where space_id is not null`, `(author_id)`.
  - `question_answers(id uuid pk default gen_random_uuid(), space_id uuid not null → spaces on delete cascade, question_id uuid not null → questions (sem `on delete`: NO ACTION, ver Ruling), author_id uuid not null → auth.users on delete cascade, body text not null check (char_length(btrim(body)) between 1 and 1000), created_at, updated_at, unique (space_id, question_id, author_id))`; índices `(question_id)`, `(author_id)`. RLS ativa, **sem políticas**, sem grants para `authenticated`.
  - `private.reject_closed_space()` — função de trigger (`before insert or update or delete`) que levanta `space_closed` se `spaces.closed` do `space_id` da linha (`new` ou `old`) for verdade; reutilizada nas Tasks 7 (goals, countdowns). Aqui: trigger em `questions` só para `deck = 'custom'`.
  - `private.question_visible(p_question uuid) returns boolean` (security definer): `active and ((space_id is null and (publish_on is null or publish_on <= (now() at time zone 'utc')::date + 1)) or (deck = 'custom' and space_id = my_space()))`.
  - `private.question_has_answers(p_question uuid) returns boolean` (security definer).
- RLS `questions`: `grant select, insert (deck, body, space_id, author_id), delete to authenticated`.
  - `questions_read` select: `(space_id is null and active and (publish_on is null or publish_on <= (now() at time zone 'utc')::date + 1)) or (deck = 'custom' and private.is_member(space_id))`.
  - `questions_create` insert: `deck = 'custom' and space_id = my_space() and author_id = (select auth.uid())`.
  - `questions_delete` delete: `deck = 'custom' and author_id = (select auth.uid()) and space_id = my_space() and not private.question_has_answers(id)`.
  - Sem update para `authenticated` (as globais mudam só no painel).
- Produces (funções, `grant execute ... to authenticated`):
  - `answer_question(p_question uuid, p_text text) returns void`
  - `question_answers_list(p_space uuid default null) returns table (question_id uuid, deck text, question_body text, question_active boolean, my_answer text, my_updated_at timestamptz, partner_answered boolean, partner_answer text, partner_updated_at timestamptz)` — uma linha por pergunta com alguma resposta no espaço.
  - `nos_summary() returns table (questions_waiting int, goals_done int, goals_total int, capsules_to_open int)` — assinatura fixa desde já; aqui `goals_*` e `capsules_to_open` devolvem `0` (as Tasks 7 e 10 fazem `create or replace` com a mesma assinatura).
- Erros: `no_space`, `space_closed`, `question_not_found`, `empty_text`, `text_too_long`.
- `notifications`: `alter table notifications drop constraint notifications_kind_check, add constraint notifications_kind_check check (kind in ('partner_wrote','revealed','reminder','partner_answered','answers_revealed'))`; `create or replace function notifications_before_insert()` com `new.kind in ('partner_wrote','revealed','partner_answered','answers_revealed')` → `subject_id := auth.uid()`.
- `export_my_data()` (create or replace, corpo atual + chaves novas): `question_answers: [{question_id, deck, question, body, created_at, updated_at}]` (as minhas, com o texto da pergunta) e `custom_questions: [{id, space_id, body, created_at}]` (as que criei).
- `leave_space_db()` (create or replace, corpo atual +): antes de `update members`, `delete from question_answers where space_id = p_space and author_id = p_user`; apagar as minhas `custom` desse espaço sem respostas; nas que ainda têm respostas do par, `author_id = null`; a lista de avisos pendentes apagados para o par passa a `('partner_wrote','revealed','partner_answered','answers_revealed')`.

Regras de `answer_question` (o essencial da segurança, escrito aqui):

```sql
-- dentro de answer_question, depois de validar espaço (no_space / space_closed) e texto (empty_text / text_too_long):
if not private.question_visible(p_question) then raise exception 'question_not_found'; end if;
perform pg_advisory_xact_lock(hashtextextended(e.id::text || '/q/' || p_question::text, 0));
insert into question_answers (space_id, question_id, author_id, body)
values (e.id, p_question, uid, t)
on conflict (space_id, question_id, author_id) do update set body = excluded.body, updated_at = now()
returning (xmax = 0) into is_first;
if not is_first then return; end if;            -- editar não avisa
-- par ativo? kind = 'answers_revealed' se o par já respondeu, senão 'partner_answered'
-- data = {author_name, author_pronoun, question_id}  (nunca body nem texto da pergunta)
```

E a regra de visibilidade em `question_answers_list` (igual ao diário):

```sql
case when mine.body is not null then theirs.body end as partner_answer
```

`nos_summary().questions_waiting` = perguntas visíveis (`private.question_visible`) com resposta do par e sem a minha, no `my_space()`.

- [ ] **Step 1: Escrever os testes** em `130_questions.test.sql` (blocos `do $$ … $$` com `assert`, auxiliares `tests.make_user`, `tests.as_user`, `tests.as_service`, `tests.throws`, casal com `create_space` + `tests.join_space_code` como em `050_reminders.test.sql`). Inserir à mão (como admin) duas globais `fun` e uma `daily` para os testes:
  - `cliente_nao_le_respostas`: como R, `tests.throws('select * from question_answers', 'permission denied%')`.
  - `as_cegas`: M responde "segredo" → para R, `partner_answered = true`, `partner_answer is null`; R responde → `partner_answer = 'segredo'`.
  - `resumo_nao_revela`: com M respondida e R não, `nos_summary()` como R → `questions_waiting = 1`, `goals_total = 0`, `capsules_to_open = 0`; e nenhuma coluna de `question_answers_list` contém `'segredo'` (`assert not (row_to_json(x)::text like '%segredo%')`).
  - `avisos`: 1.ª resposta de M → 1 aviso `partner_answered` para R com `data ?& array['author_name','author_pronoun','question_id']` e `not (data::text like '%segredo%')`; R responde → aviso `answers_revealed` para M; R edita → nenhum aviso novo.
  - `segundo_a_responder_revela`: M e R respondem a uma pergunta nova em sequência → exatamente 1 `partner_answered` (para R) e 1 `answers_revealed` (para M).
  - `publicacao_ate_amanha_utc`: `daily` com `publish_on = (now() at time zone 'utc')::date + 1` visível em `select` e aceite em `answer_question`; `+ 2` invisível e `question_not_found`.
  - `pergunta_invisivel`: `active = false` → `question_not_found`; `custom` de outro espaço → `question_not_found`.
  - `limites`: `'   '` → `empty_text`; 1001 caracteres → `text_too_long`; 1000 → ok.
  - `nossas`: R insere `custom` (200 caracteres ok; 201 → erro de check); M vê-a; X não; `delete` de M afeta 0 linhas; depois de M responder, `delete` de R afeta 0 linhas; sem respostas, R apaga.
  - `globais_so_no_painel`: R a inserir `deck = 'fun'` → violação de política (`'%row-level security%'`); `update questions` → `'permission denied%'`.
  - `espaco_fechado`: depois de `leave_space_db(M, e)`, R → `answer_question` dá `space_closed` e insert `custom` dá `space_closed`.
  - `sair_apaga_o_meu`: com uma pergunta revelada, uma `custom` de M sem respostas e outra `custom` de M com resposta de R, `leave_space_db(M, e)` → R vê a sua resposta com `partner_answered = false`; a `custom` sem respostas desapareceu; a outra ficou com `author_id is null`; avisos pendentes `partner_answered`/`answers_revealed` para R apagados; os enviados perderam `author_name`.
  - `anterior_so_leitura`: `question_answers_list(p_space => e)` funciona para R depois de o espaço fechar; X → `no_space`.
  - `exportar`: `export_my_data()` de M tem `question_answers` com `question` preenchido e `custom_questions` com as que criou; não tem respostas de R.
  - `limpeza_apaga_espaco_com_respostas`: os dois saem (`leave_space_db` a cada um, com respostas e `custom` de ambos) → `daily_cleanup()` como serviço apaga o espaço sem erro de chave estrangeira.
  - `servico_le`: como serviço, `select count(*) from question_answers` corre.
- [ ] **Step 2:** `npm run db:test -- 130` → FALHA (tabelas não existem).
- [ ] **Step 3:** Escrever a migração (tabelas, índices, auxiliares `private`, triggers, RLS, grants incl. `service_role`, funções, avisos, `export_my_data`, `leave_space_db`, `nos_summary`).
- [ ] **Step 4:** `npm run db:test` → todos `ok` (incluindo os antigos: `060_notifications`, `080_leave_privacy`, `110_service_role_grants`).
- [ ] **Step 5:** Commit `"Base de dados: perguntas às cegas"`.

### Task 2: Perguntas de arranque e como publicar novas

**Files:**
- Create: `supabase/migrations/20261218000200_questions_seed.sql`
- Create: `docs/perguntas-admin.md`
- Test: `supabase/tests/140_questions_seed.test.sql`

**Interfaces:**
- Consumes: tabela `questions` (Task 1).
- Produces: linhas globais com ids fixos `'00000000-0000-4000-8000-000000000' || D || PP` em que `D` é o dígito do baralho (`fun` 1, `romantic` 2, `deep` 3, `future` 4, `travel` 5, `proust` 6) e `PP` a posição com dois algarismos; `daily` usa `7` + três algarismos (`...000007001` a `...000007060`, ou seja `'00000000-0000-4000-8000-00000000' || (7000 + n)`). `insert ... on conflict (id) do nothing` (repetir não estraga edições feitas no painel).

Conteúdo:
- `fun`, `romantic`, `deep`, `future`, `travel`: 15 perguntas cada, `position` 1–15, `publish_on` null. PT-PT, tratamento por "tu", curtas (≤ 140 de preferência, nunca > 300), calorosas, sem conteúdo sexual, escritas para o casal (ex.: fun "Se fôssemos uma dupla de filme, qual seria?"; romantic "Qual foi o momento em que percebeste que gostavas de mim?"; deep "Que medo teu gostavas que eu conhecesse melhor?"; future "Como imaginas um domingo nosso daqui a dez anos?"; travel "Que viagem nossa repetias amanhã, tal e qual?").
- `proust`: o questionário de 1890 (domínio público), traduzido e adaptado a "tu" e a uma pessoa qualquer, 26 perguntas, por esta ordem: principal traço do teu carácter; qualidade que mais admiras numa pessoa; o que mais aprecias nos teus amigos; principal defeito; ocupação preferida; sonho de felicidade; qual seria a tua maior infelicidade; o que gostarias de ser; país onde gostarias de viver; cor preferida; flor preferida; pássaro preferido; autores preferidos em prosa; poetas preferidos; heróis ou heroínas na ficção; compositores preferidos; pintores preferidos; heróis na vida real; figuras da história que mais admiras; nomes preferidos; o que detestas acima de tudo; dom da natureza que gostarias de ter; estado de espírito neste momento; erros que te inspiram mais indulgência; comida e bebida preferidas; o teu lema. (Ficam de fora "como gostarias de morrer", "figuras históricas que mais desprezas", "o feito militar" e "a reforma" — bom gosto.)
- `daily`: 60 perguntas, `position` n = 1–60, `publish_on = date '2026-12-21' + (n - 1)` (de 21/12/2026 a 18/02/2027), leves, de responder em um minuto, nenhuma repetida dos outros baralhos; a de 25/12 sobre o Natal e a de 01/01/2027 sobre o ano novo; a de 14/02/2027 sobre o Dia dos Namorados.
- `docs/perguntas-admin.md` (PT-PT, para o Roberto): abrir o painel do Supabase → Table Editor → `questions` → Insert row; campos a preencher (`deck` com os valores possíveis e o nome que aparece na app, `body` ≤ 300, `position`, `publish_on` AAAA-MM-DD ou vazio) e os que ficam por defeito (`id`, `active`, `created_at`, `space_id`/`author_id` vazios); quando aparece (logo, ou no dia indicado — no telemóvel conta a data local); para tirar: `active = false`, nunca apagar (respostas ficam em "Respondidas"); corrigir um texto edita-se no sítio e todos veem; não mexer nas linhas `custom` (são dos casais); um exemplo SQL para um lote no SQL Editor (`insert into questions (deck, body, position, publish_on) values (...)`); como pedir ao Claude um lote novo de "pergunta de hoje".

- [ ] **Step 1: Testes** em `140_questions_seed.test.sql`:
  - `contagens`: `count(*)` por `deck` = fun 15, romantic 15, deep 15, future 15, travel 15, proust 26, daily 60; nenhuma `custom`.
  - `ids_fixos`: `exists (select 1 from questions where id = '00000000-0000-4000-8000-000000000101' and deck = 'fun' and position = 1)`, idem `...000000000626` (proust 26) e `...000000007060` (daily 60).
  - `datas_da_pergunta_de_hoje`: `min(publish_on) = '2026-12-21'`, `max = '2027-02-18'`, `count(distinct publish_on) = 60`; nenhuma outra `deck` tem `publish_on`.
  - `textos_limpos`: todas `body = btrim(body)`, `char_length(body) <= 300`, `body like '%?'` (todas são perguntas), `count(distinct lower(body)) = count(*)`.
  - `todas_globais_ativas`: `space_id is null and author_id is null and active` em todas.
- [ ] **Step 2:** `npm run db:test -- 140` → FALHA.
- [ ] **Step 3:** Escrever a migração e `docs/perguntas-admin.md`.
- [ ] **Step 4:** `npm run db:test` → todos `ok`.
- [ ] **Step 5:** Commit `"Perguntas: perguntas de arranque e guia para publicar novas"`.

### Task 3: Avisos das perguntas

**Files:**
- Modify: `supabase/functions/_shared/textos.ts`, `supabase/functions/_shared/textos.test.ts`
- Modify: `mobile/src/lib/avisos.ts`, `mobile/src/lib/avisos.test.ts`

**Interfaces:**
- Produces (`textos.ts`): `TipoAviso = "partner_wrote" | "revealed" | "reminder" | "partner_answered" | "answers_revealed"` (a Task 11 junta `"capsule_ready" | "capsule_opened"`). Título `"Perguntas às cegas"` para os dois tipos novos. Corpo:
  - `partner_answered`: he `"O {n} respondeu a uma pergunta · responde para ver"`, she `"A {n} respondeu…"` (mesmo resto), neutral `"{n} respondeu a uma pergunta · responde para ver"`, sem nome `"O teu par respondeu a uma pergunta · responde para ver"`.
  - `answers_revealed`: sempre `"As vossas respostas estão reveladas"`.
  - `mensagemPush`: `data` passa a `{ kind, day: dados.day ?? null }` mais `question_id` **só** quando `dados.question_id` é string (os tipos antigos ficam exatamente iguais).
- Produces (`avisos.ts`): `DadosAviso = { tipo: string; dia?: string; perguntaId?: string }`; `dadosDoAviso` lê `question_id` (string); `destinoDoAviso(d): Href` — `partner_answered`/`answers_revealed` com `perguntaId` → `/nos/perguntas/{perguntaId}`, sem id → `/nos/perguntas`; resto → `/(tabs)/diario` (a Task 11 junta as cápsulas).

- [ ] **Step 1: Testes** — `textos.test.ts`: casos `partner_answered ele|ela|neutro|sem nome`, `answers_revealed`, título `"Perguntas às cegas"`; `mensagem_push_pergunta` → `data = { kind: "partner_answered", day: null, question_id: "q1" }` e sem `"segredo"` quando `dados` traz `body: "segredo"`; os testes antigos continuam (`mensagem_push_sem_dia` igual). `avisos.test.ts`: `destino_pergunta` (`{tipo:'partner_answered', perguntaId:'q1'}` → `'/nos/perguntas/q1'`), `destino_pergunta_sem_id` → `'/nos/perguntas'`, `dados_le_question_id`, `destino_diario_igual` para os tipos antigos.
- [ ] **Step 2:** `npm run fn:test` e `cd mobile && npx jest avisos` → FALHAM.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm run fn:test` → ok; `cd mobile && npm run typecheck && npx jest avisos` → ok.
- [ ] **Step 5:** Commit `"Avisos: respostas das perguntas"`.

### Task 4: Api das perguntas (Supabase e demonstração)

**Files:**
- Modify: `mobile/src/api/tipos.ts`, `api.ts`, `mapeadores.ts`, `supabase.ts`, `erros.ts`, `demo.ts`
- Modify: `mobile/src/textos/pt.ts` (chaves `erro_*` novas)
- Test: `mobile/src/api/mapeadores.test.ts`, `supabase.test.ts`, `erros.test.ts`, `demo.test.ts`, `mobile/src/lib/copia.test.ts`

**Interfaces:**
- Produces (`tipos.ts`):
  ```ts
  export type Baralho = 'divertidas' | 'romanticas' | 'profundas' | 'futuro' | 'viagens' | 'proust' | 'hoje' | 'nossas';
  export type Pergunta = { id: string; baralho: Baralho; texto: string; posicao: number; publicarEm: string | null; autorId: string | null; criadaEm: string };
  export type RespostaPergunta = { perguntaId: string; baralho: Baralho; pergunta: string; ativa: boolean; minha: string | null; minhaEm: string | null; parRespondeu: boolean; parResposta: string | null; parEm: string | null };
  export type ResumoNos = { perguntasPorResponder: number; objetivosCumpridos: number; objetivosTotal: number; capsulasParaAbrir: number };
  ```
  Mapa de baralhos BD↔app: `fun→divertidas, romantic→romanticas, deep→profundas, future→futuro, travel→viagens, proust→proust, daily→hoje, custom→nossas`.
- Produces (`Api`):
  - `perguntas(): Promise<Pergunta[]>` — `from('questions').select('*').order('deck').order('position').order('created_at')` (RLS já filtra).
  - `respostasPerguntas(espacoId?: string): Promise<RespostaPergunta[]>` — `rpc('question_answers_list', { p_space })`.
  - `responderPergunta(perguntaId: string, texto: string): Promise<void>` — `rpc('answer_question', ...)`.
  - `criarPergunta(texto: string): Promise<Pergunta>` — insert `{ deck: 'custom', body, space_id, author_id }`.
  - `apagarPergunta(id: string): Promise<void>` — `delete().eq('id', id).select('id')`; 0 linhas → `ErroApp('pergunta_com_respostas')`.
  - `resumoNos(): Promise<ResumoNos>` — `rpc('nos_summary')`, primeira linha, zeros se vazia.
- Erros (`CODIGOS_DA_BD`): `question_not_found → pergunta_inexistente`; textos `erro_pergunta_inexistente: 'Esta pergunta já não está disponível.'`, `erro_pergunta_com_respostas: 'Já há respostas a esta pergunta; por isso fica.'` (ambos em `TEXTOS_ERRO`).
- Demo (`demo.ts`): ~14 perguntas fictícias (2 por baralho + 2 de "hoje", uma com `publicarEm = hojeLocal()` e outra de ontem); estado inicial: 1 revelada (Rita e Tiago), 1 só do Tiago (às cegas), 1 só da Rita; `responderPergunta` aplica a mesma regra às cegas; `resumoNos` coerente com os dados (objetivos/cápsulas 0 até às Tasks 8 e 12).

- [ ] **Step 1: Testes:**
  - `mapeadores.test.ts`: `baralho_ida_e_volta` (os 8 valores); `respostaDe` com linha `partner_answer: null`.
  - `supabase.test.ts`: `responderPergunta chama answer_question` com `{ p_question: 'q1', p_text: 'olá' }`; `respostasPerguntas` mapeia e passa `p_space: undefined`; `apagarPergunta sem linhas dá pergunta_com_respostas`; `resumoNos vazio dá zeros`.
  - `erros.test.ts`: `question_not_found` → `'Esta pergunta já não está disponível.'`.
  - `demo.test.ts`: `demo_perguntas_as_cegas` (a do Tiago tem `parRespondeu: true, parResposta: null` até `responderPergunta`, depois `parResposta` preenchida); `demo_resumo` (`perguntasPorResponder = 1`).
  - `copia.test.ts`: `dados_json_inclui_respostas` — `prepararCopia` com `exportar` a devolver `{ moments: [], question_answers: [{ body: 'x' }] }` → `dados.json` do ZIP contém `question_answers`.
- [ ] **Step 2:** `cd mobile && npx jest api copia` → FALHA.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `cd mobile && npm run typecheck && npx jest` → tudo ok.
- [ ] **Step 5:** Commit `"Api: perguntas às cegas"`.

### Task 5: Ecrãs das perguntas

**Files:**
- Create: `mobile/src/ui/TextoEscondido.tsx` + `TextoEscondido.test.tsx` (o `Escondido` de `CartaoDia.tsx` passa para aqui, sem mudar o aspeto; `CartaoDia` passa a usá-lo)
- Modify: `mobile/src/ui/Icone.tsx` (+ ícones `pergunta`, `bandeira`, `envelope`, `ampulheta` — os da Task 9 e 13 ficam já desenhados), `mobile/src/ui/index.ts`, `mobile/app/dev/catalogo.tsx`
- Create: `mobile/src/perguntas/estado.ts` + `estado.test.ts`, `mobile/src/perguntas/usePerguntas.ts` + `usePerguntas.test.ts`
- Create: `mobile/src/ecras/Perguntas.tsx`, `Baralho.tsx`, `Pergunta.tsx`, `mobile/src/ecras/perguntas.test.tsx`
- Create: `mobile/app/(tabs)/nos/perguntas/index.tsx`, `baralho/[baralho].tsx`, `[id].tsx`
- Create: `mobile/src/dev/exemplosPerguntas.tsx`; Modify: `mobile/app/dev/ecra.tsx` (ramo `nome=perguntas`)
- Modify: `mobile/scripts/rotas-visuais.json`, `mobile/src/textos/pt.ts`

**Interfaces:**
- Consumes: `api.perguntas`, `respostasPerguntas`, `responderPergunta`, `criarPergunta`, `apagarPergunta` (Task 4); `hojeLocal()`.
- Produces (`estado.ts`, puro):
  - `type EstadoPergunta = 'por_responder' | 'a_espera' | 'par_respondeu' | 'reveladas'`
  - `estadoDe(r: RespostaPergunta | undefined): EstadoPergunta`
  - `visivelHoje(p: Pergunta, hoje: string): boolean` — `publicarEm == null || publicarEm <= hoje`
  - `perguntaDeHoje(lista: Pergunta[], hoje: string): Pergunta | null` — `baralho === 'hoje' && publicarEm === hoje`
  - `resumoBaralho(b: Baralho, perguntas, respostas, hoje): { total: number; respondidasPelosDois: number; parEsperaPorMim: boolean }` — para `hoje` conta só as de dias passados ("Perguntas de outros dias")
- Produces (`usePerguntas.ts`): `usePerguntas(): { perguntas, respostas: Map<string, RespostaPergunta>, aCarregar, erro, recarregar(), responder(id, texto), criar(texto), apagar(id) }` — estado só em memória; recarrega ao ganhar foco.
- Produces (`TextoEscondido`): `<TextoEscondido linha={number} texto={string} convite={boolean} />` — linhas fictícias desfocadas, fora da acessibilidade (`testID="bloco-desfocado"`), nunca recebe o texto real.
- Rotas: `/nos/perguntas` (lista), `/nos/perguntas/baralho/[baralho]` (`baralho` ∈ valores de `Baralho` + `respondidas`), `/nos/perguntas/[id]`.
- Ecrãs (apresentação pura, props + callbacks, como `Nos.tsx`):
  - `Perguntas`: cartão "Pergunta de hoje" (se houver) no topo; lista dos baralhos pela ordem Divertidas · Românticas · Profundas · Futuro · Viagens · Proust · As nossas · Perguntas de outros dias · Respondidas, cada um com "N de M respondidas pelos dois" e ponto (`testID="ponto-{baralho}"`) quando `parEsperaPorMim`.
  - `Baralho`: lista das perguntas com o estado: `t('perguntas_por_responder')` "Por responder"; `"Respondeste · à espera de {par}"`; `"{par} respondeu · responde para ver"` (em destaque); `"Reveladas"` + início das duas respostas. Em "As nossas": `BotaoIcone` no cabeçalho para criar (folha com `Campo` até 200 e contador) e apagar só nas minhas sem respostas (confirmação numa folha). Em "Respondidas": todas com a minha resposta, incluindo `ativa: false`.
  - `Pergunta`: pergunta em destaque; campo da minha resposta em Caveat (até 1000, contador); resposta do par com `TextoEscondido` até eu guardar; depois de guardar mostra as duas; "Editar" na minha; espaço fechado → só leitura.

- [ ] **Step 1: Testes:**
  - `estado.test.ts`: os 4 estados; `pergunta_de_hoje_usa_data_local` — com perguntas de `'2026-12-20'` e `'2026-12-21'` e `hoje = '2026-12-20'` → devolve a de 20; a de 21 `visivelHoje` falso; `resumoBaralho` conta "respondidas pelos dois".
  - `usePerguntas.test.ts`: `nao_guarda_em_disco` — depois de carregar e responder, `AsyncStorage.setItem` nunca foi chamado.
  - `TextoEscondido.test.tsx`: não tem texto real; `bloco-desfocado` escondido da acessibilidade. `CartaoDia.test.tsx` continua a passar sem mudanças.
  - `perguntas.test.tsx` (rotas com `api` falsa, como `nos.test.tsx`): `lista_mostra_ponto_quando_par_espera`; `pergunta_as_cegas_nao_mostra_texto` (`queryByText('segredo')` nulo antes de guardar; `api.responderPergunta` chamado com o texto aparado; depois do `recarregar`, `getByText('segredo')`); `erro_ao_guardar_mantem_texto` (rejeição de rede → o campo mantém o texto e aparece `t('erro_rede')`); `nossas_criar_e_apagar` (só a minha sem respostas tem "Apagar"); `respondidas_inclui_inativas`; `espaco_fechado_so_leitura`.
- [ ] **Step 2:** `cd mobile && npx jest perguntas TextoEscondido CartaoDia` → FALHA.
- [ ] **Step 3:** Implementar ícones, `TextoEscondido`, lógica, ecrãs, rotas, exemplos de `/dev/ecra?nome=perguntas&estado=` `lista`, `lista-vazia`, `baralho`, `nossas`, `nossas-criar`, `pergunta-cegas`, `pergunta-escrever`, `pergunta-revelada`, `respondidas`, e acrescentá-los a `rotas-visuais.json`.
- [ ] **Step 4:** `cd mobile && npm run typecheck && npx jest` → ok; `cd mobile && npm run visual` → sem problemas; ver os screenshots em `mobile/test-out/visual/` (claro e escuro).
- [ ] **Step 5:** Commit `"Ecrãs: perguntas às cegas"`.

### Task 6: Nós — bloco "Para os dois" e pergunta de hoje

**Files:**
- Modify: `mobile/src/ecras/Nos.tsx`, `mobile/app/(tabs)/nos/index.tsx`, `mobile/src/ecras/nos.test.tsx`, `mobile/app/dev/ecra.tsx` (exemplos de Nós), `mobile/scripts/rotas-visuais.json`, `mobile/src/textos/pt.ts`

**Interfaces:**
- Consumes: `api.resumoNos()`, `api.perguntas()` (Task 4), `perguntaDeHoje` (Task 5).
- Produces (`PropsNos`, campos novos, todos opcionais para os ecrãs de exemplo antigos não mudarem):
  ```ts
  resumo?: ResumoNos | null;
  perguntaHoje?: { id: string; texto: string } | null;
  aoPerguntas?: () => void;
  aoPerguntaHoje?: (id: string) => void;
  /** As Tasks 9 e 13 juntam: proximaContagem, aoObjetivos, aoContagens, aoCapsulas. */
  ```
- Ecrã: por baixo do bloco do início da relação, cartão "Pergunta de hoje" (`testID="nos-pergunta-hoje"`, só se houver); depois `Cartao` "Para os dois" (`t('nos_para_os_dois')`) com a `Linha` **Perguntas** e valor `"{n} por responder"` só quando `perguntasPorResponder > 0`. As linhas de Objetivos e Cápsulas **não** aparecem nesta tarefa (cada fase acrescenta a sua, para um corte no domingo deixar a app coerente).
- Rota: carrega `resumoNos()` e `perguntas()` ao ganhar foco (`useFocusEffect`); erro → o bloco aparece sem números (nunca bloqueia Nós).

- [ ] **Step 1: Testes** (`nos.test.tsx`): `para_os_dois_perguntas` (com `resumoNos` a devolver `perguntasPorResponder: 2` → `getByText('2 por responder')`; premir → `router.push('/nos/perguntas')`); `pergunta_de_hoje_em_nos` (pergunta com `publicarEm = hojeLocal()` → cartão com o texto; premir → `push('/nos/perguntas/<id>')`); `resumo_falha_nao_bloqueia` (rejeição → a linha Perguntas aparece sem número).
- [ ] **Step 2:** `cd mobile && npx jest nos` → FALHA.
- [ ] **Step 3:** Implementar; exemplos `/dev/ecra?nome=nos&estado=para-os-dois` e `para-os-dois-hoje` em `rotas-visuais.json`.
- [ ] **Step 4:** `cd mobile && npm run typecheck && npx jest && npm run visual` → ok.
- [ ] **Step 5:** Commit `"Nós: bloco Para os dois e pergunta de hoje"`.

---

## Fase 2 — Objetivos e contagens

### Task 7: Base de dados dos objetivos e contagens

**Files:**
- Create: `supabase/migrations/20261218000300_goals_countdowns.sql`
- Test: `supabase/tests/150_goals_countdowns.test.sql`
- Modify: `docs/base-de-dados-nomes.md`

**Interfaces:**
- Consumes: `private.reject_closed_space()` (Task 1), `my_space()`, `private.is_member`.
- Produces:
  - `goals(id uuid pk default gen_random_uuid(), space_id uuid not null → spaces on delete cascade, author_id uuid not null → auth.users on delete cascade, title text not null check 1–120 (btrim), category text not null default 'other' check in ('travel','milestones','dates','home','other'), note text check (char_length(note) <= 1000), target_date date, done_at timestamptz, done_by uuid → auth.users on delete set null, created_at, updated_at)`; índices `(space_id)`, `(author_id)`, `(done_by)`.
  - `countdowns(id uuid pk default gen_random_uuid(), space_id ..., author_id ..., title text not null check 1–60 (btrim), day date not null, emoji text check (char_length(emoji) <= 16), yearly boolean not null default false, created_at, updated_at)`; índices `(space_id)`, `(author_id)`.
  - Trigger `goals_before_save` (before insert or update): `updated_at = now()` em update; quando `done_at` muda de null para valor → `done_by := auth.uid()`; de valor para null → `done_by := null`; o cliente não escreve `done_by`. `countdowns` só `updated_at`. Trigger `private.reject_closed_space()` nas duas.
  - RLS (as duas tabelas): `grant select, insert, update, delete to authenticated`, mas `update` só nas colunas editáveis (`goals`: `title, category, note, target_date, done_at`; `countdowns`: `title, day, emoji, yearly`); select `private.is_member(space_id)`; insert `author_id = (select auth.uid()) and space_id = my_space()`; update `space_id = my_space()` (using e with check — qualquer um dos dois edita); delete `author_id = (select auth.uid()) and space_id = my_space()`. Grants a `service_role`.
  - `nos_summary()` (create or replace, mesma assinatura): `goals_done`, `goals_total` a partir de `goals` do `my_space()`.
  - `export_my_data()` +`goals: [{id, space_id, title, category, note, target_date, done_at, created_at}]` e `countdowns: [{id, space_id, title, day, emoji, yearly}]` (os que criei).
  - `leave_space_db()` + `delete from goals/countdowns where space_id = p_space and author_id = p_user` e `update goals set done_by = null where space_id = p_space and done_by = p_user`.

- [ ] **Step 1: Testes** (`150_goals_countdowns.test.sql`): `par_ve_e_edita` (M edita o título do objetivo de R → 1 linha); `par_nao_apaga` (delete de M no de R → 0 linhas; R apaga o seu → 1); `cumprir_guarda_quem` (M põe `done_at = now()` → `done_by = M`; R põe `done_at = null` → `done_by is null`; R tenta `update goals set done_by = ...` → `'permission denied%'`); `limites` (título 121 → check; nota 1001 → check; contagem título 61 → check; categoria `'x'` → check); `estranho_nao_ve` (X vê 0 linhas); `espaco_fechado` (depois de `leave_space_db(M,e)`, insert de R → `space_closed`); `sair_apaga_o_meu` (objetivos/contagens de M desaparecem; objetivo de R cumprido por M fica cumprido com `done_by is null`); `exportar` (só os meus); `resumo` (`nos_summary()` com 3 objetivos, 1 cumprido → `goals_done = 1, goals_total = 3`); `limpeza_apaga_espaco`.
- [ ] **Step 2:** `npm run db:test -- 150` → FALHA.
- [ ] **Step 3:** Migração.
- [ ] **Step 4:** `npm run db:test` → todos `ok`.
- [ ] **Step 5:** Commit `"Base de dados: objetivos e contagens"`.

### Task 8: Api e lógica dos objetivos e contagens

**Files:**
- Modify: `mobile/src/api/tipos.ts`, `api.ts`, `mapeadores.ts`, `supabase.ts`, `demo.ts` (+ testes respetivos)
- Create: `mobile/src/objetivos/contagens.ts` + `contagens.test.ts`, `mobile/src/objetivos/validar.ts` + `validar.test.ts`

**Interfaces:**
- Produces (`tipos.ts`):
  ```ts
  export type CategoriaObjetivo = 'viagem' | 'marcos' | 'encontros' | 'casa' | 'outros';
  export type Objetivo = { id: string; autorId: string; titulo: string; categoria: CategoriaObjetivo; nota: string | null; dataAlvo: string | null; cumpridoEm: string | null; cumpridoPor: string | null; criadoEm: string };
  export type NovoObjetivo = Pick<Objetivo, 'titulo' | 'categoria' | 'nota' | 'dataAlvo'>;
  export type Contagem = { id: string; autorId: string; titulo: string; dia: string; emoji: string | null; anual: boolean };
  export type NovaContagem = Omit<Contagem, 'id' | 'autorId'>;
  ```
  Categorias BD↔app: `travel→viagem, milestones→marcos, dates→encontros, home→casa, other→outros`.
- Produces (`Api`): `objetivos(espacoId?: string): Promise<Objetivo[]>`; `guardarObjetivo(o: NovoObjetivo & { id?: string }): Promise<Objetivo>`; `marcarObjetivo(id: string, cumprido: boolean): Promise<Objetivo>` (`done_at = now ISO | null`); `apagarObjetivo(id: string): Promise<void>`; `contagens(espacoId?: string): Promise<Contagem[]>`; `guardarContagem(c: NovaContagem & { id?: string }): Promise<Contagem>`; `apagarContagem(id: string): Promise<void>`.
- Produces (`contagens.ts`, puro):
  - `proximaData(c: Contagem, hoje: string): string | null` — não anual: `c.dia` se `>= hoje`, senão null; anual: próxima ocorrência `>= hoje`; 29/02 num ano comum → 01/03 (como `anosAntes` da demo).
  - `diasAte(dia: string, hoje: string): number`
  - `textoContagem(n: number): string` — `0 → 'É hoje ❤'`, `1 → 'É amanhã'`, `n → 'Faltam {n} dias'`.
  - `aniversario(inicio: string | null, hoje: string): { dia: string; anos: number; dias: number } | null` — próxima data `>= hoje` com o mesmo dia/mês de `inicio`, `anos` ≥ 1; texto `'Faltam {n} dias para fazerem {anos} anos'`, `'É amanhã: fazem {anos} anos'`, `'Fazem hoje {anos} anos ❤'` (chaves `contagens_aniversario_*`).
  - `ordenarContagens(lista: Contagem[], hoje: string): { proximas: { c: Contagem; dia: string; dias: number }[]; passadas: Contagem[] }` — próximas por data; passadas só as não anuais.
  - `categoriaDoMomento(c: CategoriaObjetivo): string` — `viagem → 'Viagem'`, `encontros → 'Data especial'`, `casa → 'Casa'`, resto → `''` (valores de `SUGESTOES_CATEGORIA`).
- Produces (`validar.ts`): `validarObjetivo(f: { titulo: string; categoria: CategoriaObjetivo; nota: string; data: string })` e `validarContagem(f: { titulo: string; data: string; emoji: string; anual: boolean })` → `{ erros, dados }` como `validarMomento` (limites 120/1000 e 60; data DD/MM/AAAA via `lerData`).
- Demo: 8 objetivos (3 cumpridos, categorias variadas, um da Rita cumprido pelo Tiago), 3 contagens (uma viagem a 23 dias com ✈️, um aniversário anual, uma passada); `resumoNos` passa a contar os objetivos.

- [ ] **Step 1: Testes:** `contagens.test.ts` → `contagens_datas_dificeis`: `proximaData({dia:'2024-02-29', anual:true}, '2027-01-10') = '2027-03-01'`; `proximaData` anual com dia = hoje → hoje e `textoContagem(0) = 'É hoje ❤'`; não anual passada → null e aparece em `passadas`; `aniversario('2023-12-21', '2026-12-21')` → `{ dias: 0, anos: 3 }`; `aniversario('2026-12-21','2026-12-21')` → `anos: 1, dias: 365`; `categoriaDoMomento('encontros') = 'Data especial'`. `validar.test.ts`: título vazio/121, nota 1001, data inválida. `mapeadores.test.ts`: categorias ida e volta. `supabase.test.ts`: `marcarObjetivo(id, false)` envia `done_at: null`. `demo.test.ts`: `demo_objetivos` (3 de 8) e `resumoNos().objetivosCumpridos = 3`.
- [ ] **Step 2:** `cd mobile && npx jest objetivos api` → FALHA.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `cd mobile && npm run typecheck && npx jest` → ok.
- [ ] **Step 5:** Commit `"Api: objetivos e contagens"`.

### Task 9: Ecrãs dos objetivos e contagens, e em Nós

**Files:**
- Create: `mobile/src/ecras/Objetivos.tsx`, `EditorObjetivo.tsx`, `Contagens.tsx`, `EditorContagem.tsx`, `mobile/src/ecras/objetivos.test.tsx`
- Create: `mobile/app/(tabs)/nos/objetivos/index.tsx`, `objetivos/editar.tsx` (`?id=`), `mobile/app/(tabs)/nos/contagens/index.tsx`, `contagens/editar.tsx` (`?id=`)
- Modify: `mobile/app/(tabs)/momentos/editar.tsx` + `mobile/src/momentos/validar.ts` (pré-preenchimento), `mobile/src/ecras/Nos.tsx`, `mobile/app/(tabs)/nos/index.tsx`, `mobile/src/ecras/nos.test.tsx`, `mobile/src/ecras/momentos.test.tsx`
- Create: `mobile/src/dev/exemplosObjetivos.tsx`; Modify: `mobile/app/dev/ecra.tsx`, `mobile/scripts/rotas-visuais.json`, `mobile/src/textos/pt.ts`

**Interfaces:**
- Consumes: Task 8 (`Api`, `contagens.ts`, `validar.ts`), `useEspaco()` (`espaco.inicioRelacao`, `espaco.fechado`), `useSessao().userId`.
- Produces:
  - `formVazio(hoje: string, pre?: { titulo?: string; categoria?: string }): FormMomento` — a rota `/momentos/editar` aceita `?titulo=&categoria=` (só num momento novo; a data é sempre hoje).
  - `PropsNos` + `proximaContagem?: { titulo: string; emoji: string | null; dias: number } | null; aoContagens?: () => void; aoObjetivos?: () => void` — cartão `testID="nos-contagem"` ("Faltam 23 dias · Roma ✈️", usa `textoContagem`) por baixo do cabeçalho do espaço; linha **Objetivos** com `"{feitos} de {total} cumpridos"` no bloco "Para os dois" (inclui o aniversário automático na escolha da próxima contagem).
- Ecrãs:
  - `Objetivos`: `EcraLista` com secções **Por cumprir / Cumpridos**, `Chip`s de filtro (Todos · Viagem · Marcos · Encontros · Casa · Outros); cada objetivo com caixa de marcar (alvo ≥ 44); ao marcar → folha "Cumprido ❤ · Guardar como momento?" com "Guardar como momento" (→ `router.push({ pathname: '/momentos/editar', params: { titulo, categoria: categoriaDoMomento(c) } })`) e "Agora não" (não faz nada). Desmarcar não pergunta.
  - `EditorObjetivo`: título, categoria (`Escolhas`), nota, data alvo (`CampoData`, opcional); "Apagar" só se `autorId === eu`.
  - `Contagens`: aniversário automático no topo (se houver `inicioRelacao`; sem editar nem apagar); próximas por data; secção "Já passaram" com "Apagar" só nas minhas.
  - `EditorContagem`: título, data, emoji opcional (`Campo` curto), `Interruptor` "Repete todos os anos".
  - Espaço fechado: listas só para ler, sem botões de criar/editar/marcar.

- [ ] **Step 1: Testes** (`objetivos.test.tsx`, com `api` falsa): `marcar_pergunta_momento` (marcar chama `api.marcarObjetivo(id, true)`, aparece a folha; "Guardar como momento" → `push` com `{ titulo: 'Ir a Roma', categoria: 'Viagem' }`; "Agora não" → nenhum `push`); `apagar_so_quem_criou` (objetivo do par sem "Apagar" no editor); `filtro_categoria`; `contagens_ordem_e_passadas` (ordem por data, "Já passaram" com a não anual); `aniversario_automatico_sem_apagar`; `fechado_so_leitura`. `momentos.test.tsx`: `editor_pre_preenchido` (`?titulo=Ir%20a%20Roma&categoria=Viagem` → campos preenchidos, data de hoje). `nos.test.tsx`: `nos_proxima_contagem` (`'Faltam 23 dias · Roma ✈️'`, premir → `/nos/contagens`), `nos_linha_objetivos` (`'3 de 8 cumpridos'`).
- [ ] **Step 2:** `cd mobile && npx jest objetivos momentos nos` → FALHA.
- [ ] **Step 3:** Implementar; exemplos `/dev/ecra?nome=objetivos&estado=` `lista`, `lista-vazia`, `filtro`, `cumprido-folha`, `editor-novo`, `editor-par`, e `nome=contagens&estado=` `lista`, `vazia`, `editor`; `nome=nos&estado=para-os-dois-completo` (atualizado na Task 13); acrescentar a `rotas-visuais.json`.
- [ ] **Step 4:** `cd mobile && npm run typecheck && npx jest && npm run visual` → ok; ver screenshots.
- [ ] **Step 5:** Commit `"Ecrãs: objetivos e contagens"`.

---

## Fase 3 — Cápsulas do tempo

### Task 10: Base de dados das cápsulas

**Files:**
- Create: `supabase/migrations/20261218000400_time_capsules.sql`
- Test: `supabase/tests/160_time_capsules.test.sql`
- Modify: `docs/base-de-dados-nomes.md`

**Interfaces:**
- Produces:
  - `time_capsules(id uuid pk default gen_random_uuid(), space_id uuid not null → spaces on delete cascade, author_id uuid not null → auth.users on delete cascade, recipient_id uuid not null → auth.users on delete cascade, title text not null check 1–60 (btrim), body text not null check 1–5000 (btrim), open_on date not null, opened_at timestamptz, ready_notified_at timestamptz, created_at, updated_at, check (author_id <> recipient_id))`; índices `(space_id)`, `(author_id)`, `(recipient_id)`, `(open_on) where opened_at is null and ready_notified_at is null`. RLS ativa, **sem políticas**, sem grants para `authenticated`; grants a `service_role`.
  - `private.today_of(p_user uuid) returns date` — `(now() at time zone coalesce(profiles.timezone,'Europe/Lisbon'))::date`.
  - `write_capsule(p_title text, p_body text, p_open_on date) returns uuid` — espaço (`no_space`/`space_closed`); par ativo no espaço senão `no_partner`; `empty_title`/`title_too_long`/`empty_text`/`text_too_long`; `p_open_on` entre `today_of(eu) + 1` e `(today_of(eu) + interval '10 years')::date` senão `open_date_out_of_range`; `recipient_id` = o par.
  - `update_capsule(p_id uuid, p_title text, p_body text, p_open_on date) returns void` — só o autor (`not_found` para os outros); `capsule_locked` se `opened_at is not null or open_on <= today_of(recipient_id)`; mesmas validações; se `open_on` mudar → `ready_notified_at = null` e `delete from notifications where kind = 'capsule_ready' and sent_at is null and data->>'capsule_id' = p_id::text`.
  - `delete_capsule(p_id uuid) returns void` — só o autor, `capsule_locked` se `opened_at is not null`; apaga também o `capsule_ready` pendente.
  - `capsules_list(p_space uuid default null) returns table (id uuid, author_id uuid, recipient_id uuid, title text, body text, open_on date, opened_at timestamptz, created_at timestamptz, ready boolean, editable boolean)`.
  - `open_capsule(p_id uuid) returns table (...mesmas colunas)` — só quem recebe (`not_found`); `capsule_not_ready` se `open_on > today_of(eu)`; no primeiro abrir `opened_at = now()` e aviso `capsule_opened` ao autor (se ativo no espaço) com `data = {author_name, author_pronoun}` de quem abriu.
  - `create_capsule_notices(p_now timestamptz) returns int` — só `service_role`; para cada cápsula `opened_at is null and ready_notified_at is null`, quem recebe é membro `active` do espaço não fechado, `(p_now at time zone tz_recipient)::date >= open_on` **e** `(p_now at time zone tz_recipient)::time >= '09:00'` → aviso `capsule_ready` com `data = {capsule_id}` e `ready_notified_at = p_now` (com `update ... returning` como `create_reminders`, para não duplicar).
  - `notifications_kind_check` + `'capsule_ready','capsule_opened'`; `notifications_before_insert` + `capsule_opened` na lista de `subject_id := auth.uid()`.
  - `nos_summary()` (create or replace): `capsules_to_open` = recebidas por mim no `my_space()`, `opened_at is null and open_on <= today_of(eu)`.
  - `export_my_data()` + `time_capsules: [{id, space_id, title, body, open_on, opened_at, created_at}]` (só as que escrevi).
  - `leave_space_db()` + `delete from time_capsules where space_id = p_space and author_id = p_user`; avisos pendentes para o par: lista passa a `('partner_wrote','revealed','partner_answered','answers_revealed','capsule_ready','capsule_opened')`.

A regra que esconde a carta (escrita aqui; vale para `capsules_list` e `open_capsule`):

```sql
case when c.author_id = uid or (c.recipient_id = uid and c.open_on <= private.today_of(uid)) then c.body end as body,
(c.recipient_id = uid and c.open_on <= private.today_of(uid)) as ready,
(c.author_id = uid and c.opened_at is null and c.open_on > private.today_of(c.recipient_id)) as editable
```

- [ ] **Step 1: Testes** (`160_time_capsules.test.sql`): `cliente_nao_le_tabela` (`select * from time_capsules` → `'permission denied%'`); `fechada_sem_texto` (R escreve para amanhã → M vê `title`, `open_on`, `author_id = R`, `body is null`, `ready = false`; R vê `body`); `open_antes_de_tempo` (`open_capsule` de M → `capsule_not_ready`); `fuso_de_quem_recebe` (M em `Pacific/Auckland`, R em Lisboa: cápsula com `open_on = today_of(M)` escrita antes com a data mudada como admin → `ready` para M, `editable = false` para R, `update_capsule` → `capsule_locked`); `datas` (hoje → `open_date_out_of_range`; amanhã ok; `+10 anos` ok; `+10 anos +1 dia` → erro); `sem_par` (R sozinho → `no_partner`); `limites` (título 61, carta 5001, vazios); `so_o_autor` (M a editar/apagar a de R → `not_found`); `abrir_avisa_uma_vez` (dia chegado: `open_capsule` 2× → `opened_at` igual e 1 só aviso `capsule_opened` para R sem `title`/`body` em `data`); `aberta_fica` (`delete_capsule` depois de aberta → `capsule_locked`); `aviso_no_dia_as_9` (`create_capsule_notices('… 08:59 local')` → 0; às 09:05 → 1, `data = {"capsule_id": …}`; segunda chamada → 0); `mudar_data_apaga_aviso_pendente`; `sair_apaga_o_meu` (as de M desaparecem, as de R para M ficam; pendentes `capsule_ready` de R ligados às de M apagados); `exportar` (só as que escrevi, com `body`); `resumo` (`capsules_to_open = 1`); `limpeza_apaga_espaco`; `servico_chama` (`create_capsule_notices` como `authenticated` → `'permission denied%'`).
- [ ] **Step 2:** `npm run db:test -- 160` → FALHA.
- [ ] **Step 3:** Migração.
- [ ] **Step 4:** `npm run db:test` → todos `ok`.
- [ ] **Step 5:** Commit `"Base de dados: cápsulas do tempo"`.

### Task 11: Avisos das cápsulas

**Files:**
- Modify: `supabase/functions/_shared/textos.ts`, `textos.test.ts`, `supabase/functions/send-notifications/index.ts`
- Modify: `mobile/src/lib/avisos.ts`, `avisos.test.ts`

**Interfaces:**
- Consumes: `create_capsule_notices(timestamptz)` (Task 10).
- Produces: `TipoAviso` + `"capsule_ready" | "capsule_opened"`; título `"Cápsulas do tempo"`; `capsule_ready` → `"Tens uma cápsula para abrir 💌"`; `capsule_opened` → he `"O {n} abriu a tua cápsula ❤"`, she `"A {n} abriu a tua cápsula ❤"`, neutral `"{n} abriu a tua cápsula ❤"`, sem nome `"O teu par abriu a tua cápsula ❤"`. `data` sem `capsule_id` (o toque abre a lista).
- `send-notifications/index.ts`: depois de `create_reminders`, `const { error: eC } = await sb.rpc("create_capsule_notices", { p_now })` — se falhar, `console.error("create_capsule_notices", eC)` **sem** lançar (os avisos do diário continuam).
- `destinoDoAviso`: `capsule_ready`/`capsule_opened` → `/nos/capsulas`.

- [ ] **Step 1: Testes:** `textos.test.ts` — os 5 casos acima e `mensagem_push_capsula_sem_titulo` (dados com `title: "segredo"` → nada de `"segredo"` na mensagem e `data = { kind: "capsule_ready", day: null }`). `avisos.test.ts` — `destino_capsulas` para os dois tipos.
- [ ] **Step 2:** `npm run fn:test` e `cd mobile && npx jest avisos` → FALHAM.
- [ ] **Step 3:** Implementar; `npx -y deno check supabase/functions/send-notifications/index.ts` sem erros.
- [ ] **Step 4:** `npm run fn:test` → ok; `cd mobile && npm run typecheck && npx jest avisos` → ok.
- [ ] **Step 5:** Commit `"Avisos: cápsulas do tempo"`.

### Task 12: Api das cápsulas

**Files:**
- Modify: `mobile/src/api/tipos.ts`, `api.ts`, `mapeadores.ts`, `supabase.ts`, `erros.ts`, `demo.ts`, `mobile/src/textos/pt.ts` (+ testes; `copia.test.ts`)

**Interfaces:**
- Produces:
  ```ts
  export type Capsula = { id: string; autorId: string; destinatarioId: string; titulo: string; texto: string | null; abreEm: string; abertaEm: string | null; criadaEm: string; pronta: boolean; editavel: boolean };
  export type NovaCapsula = { titulo: string; texto: string; abreEm: string };
  ```
  `Api`: `capsulas(espacoId?: string): Promise<Capsula[]>`; `escreverCapsula(c: NovaCapsula): Promise<string>`; `editarCapsula(id: string, c: NovaCapsula): Promise<void>`; `apagarCapsula(id: string): Promise<void>`; `abrirCapsula(id: string): Promise<Capsula>`.
- Erros novos (`CODIGOS_DA_BD` → chave `erro_*`, todos em `TEXTOS_ERRO`): `no_partner → sem_par` ("Convida o teu par primeiro: as cápsulas são para ele ou para ela."), `empty_title → titulo_vazio` (chave já existe), `title_too_long → titulo_longo`, `open_date_out_of_range → data_fora_do_limite` ("Escolhe uma data entre amanhã e daqui a 10 anos."), `capsule_locked → capsula_bloqueada` ("Esta cápsula já está pronta a abrir; já não se muda."), `capsule_not_ready → capsula_por_abrir` ("Ainda não é o dia de abrir esta cápsula."), `not_found → nao_encontrado`.
- Demo: 4 cápsulas — uma do Tiago pronta por abrir, uma do Tiago fechada (abre daqui a 2 meses, `texto: null`), uma da Rita aberta pelo Tiago, uma da Rita fechada (editável); `abrirCapsula` aplica as mesmas regras; `resumoNos().capsulasParaAbrir = 1`.

- [ ] **Step 1: Testes:** `mapeadores.test.ts` (`capsulaDe` com `body: null`); `supabase.test.ts` (`escreverCapsula` → `rpc('write_capsule', { p_title, p_body, p_open_on })`; `abrirCapsula` devolve a primeira linha); `erros.test.ts` (os 7 códigos); `demo.test.ts` (`demo_capsula_fechada_sem_texto`, `demo_abrir_pronta`, `demo_abrir_fechada_falha` com `capsula_por_abrir`); `copia.test.ts` (`dados_json_inclui_seccoes_novas`: `goals`, `countdowns`, `time_capsules`, `question_answers`).
- [ ] **Step 2:** `cd mobile && npx jest api copia` → FALHA.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `cd mobile && npm run typecheck && npx jest` → ok.
- [ ] **Step 5:** Commit `"Api: cápsulas do tempo"`.

### Task 13: Ecrãs das cápsulas e em Nós

**Files:**
- Create: `mobile/src/ecras/Capsulas.tsx`, `EditorCapsula.tsx`, `Capsula.tsx`, `mobile/src/capsulas/seccoes.ts` + `seccoes.test.ts`, `mobile/src/ecras/capsulas.test.tsx`
- Create: `mobile/app/(tabs)/nos/capsulas/index.tsx`, `capsulas/escrever.tsx` (`?id=`), `capsulas/[id].tsx`
- Modify: `mobile/src/ecras/Nos.tsx`, `mobile/app/(tabs)/nos/index.tsx`, `mobile/src/ecras/nos.test.tsx`, `mobile/app/dev/ecra.tsx`, `mobile/scripts/rotas-visuais.json`, `mobile/src/textos/pt.ts`
- Create: `mobile/src/dev/exemplosCapsulas.tsx`

**Interfaces:**
- Consumes: Task 12; ícones `envelope`, `ampulheta` (Task 5); `diaPorExtenso`.
- Produces (`seccoes.ts`): `seccoesCapsulas(lista: Capsula[], eu: string): { paraAbrir: Capsula[]; fechadas: Capsula[]; abertas: Capsula[]; escritas: Capsula[] }` — `paraAbrir`: para mim, `pronta && !abertaEm`; `fechadas`: para mim, `!pronta`; `abertas`: para mim, `abertaEm`; `escritas`: `autorId === eu`. Datas de abertura `"Abre a {diaPorExtenso}"`.
- `PropsNos` + `aoCapsulas?: () => void` — linha **Cápsulas** no bloco "Para os dois" com `"{n} para abrir"` quando `capsulasParaAbrir > 0`.
- Ecrãs:
  - `Capsulas`: secções **Para abrir · Fechadas · Abertas · As que escrevi**; fechadas como envelope (ícone `envelope`, título, "de {par}", "Abre a 14 de fevereiro de 2027"); `BotaoIcone` "Escrever" no cabeçalho só com par e espaço aberto; sem par → explicação + convite.
  - `EditorCapsula`: título (60), carta em Caveat (5000, contador), data de abertura (`CampoData`, valida de amanhã a 10 anos na data local antes de enviar); "Apagar" com confirmação quando `editavel` ou ainda não aberta.
  - `Capsula`: pronta e por abrir → envelope com "Abrir"; ao premir chama `api.abrirCapsula`, animação curta do envelope (`Animated`, ~600 ms; com "reduzir movimento" — `AccessibilityInfo.isReduceMotionEnabled()` — aparece logo, sem animação) e mostra o texto; aberta → texto direto; minha → texto + "Editar" se `editavel`.
  - A carta aberta fica só no estado do ecrã (nada em disco).

- [ ] **Step 1: Testes:** `seccoes.test.ts` (as 4 secções a partir dos dados de exemplo). `capsulas.test.tsx`: `fechada_nunca_mostra_texto` (com `texto: null` só título/data/autor); `abrir_mostra_texto` (premir "Abrir" → `api.abrirCapsula(id)` e o texto aparece; com reduzir movimento simulado, aparece sem esperar pela animação); `escrever_valida_datas` (hoje → erro local `t('erro_data_fora_do_limite')`, sem chamar a api); `sem_par_sem_escrever`; `editar_so_editavel`; `nao_guarda_em_disco` (`AsyncStorage.setItem` nunca chamado). `nos.test.tsx`: `nos_linha_capsulas` (`'1 para abrir'` → `push('/nos/capsulas')`).
- [ ] **Step 2:** `cd mobile && npx jest capsulas nos` → FALHA.
- [ ] **Step 3:** Implementar; exemplos `/dev/ecra?nome=capsulas&estado=` `lista`, `vazia`, `sem-par`, `fechada`, `por-abrir`, `aberta`, `escrever`, `escrever-erro`, e `nome=nos&estado=para-os-dois-completo` com as três linhas; acrescentar a `rotas-visuais.json`.
- [ ] **Step 4:** `cd mobile && npm run typecheck && npx jest && npm run visual` → ok; ver screenshots claro/escuro.
- [ ] **Step 5:** Commit `"Ecrãs: cápsulas do tempo"`.

---

## Fase 4 — Lojas e entrega

### Task 14: Documentos das lojas e passos de publicação

**Files:**
- Modify: `store/privacidade.md` (tabela "Que dados guardamos": linhas **Perguntas e respostas** — as perguntas que criam e as respostas de cada um, para responderem às cegas; **Objetivos e contagens** — título, categoria, nota, datas, quem marcou como cumprido; **Cápsulas do tempo** — título, carta, data de abertura e quando foi aberta; linha **Avisos** passa a referir respostas e cápsulas e repete que nunca levam o texto; secções "Quem vê", "Levar uma cópia", "Sair do espaço" e "Apagar a conta" com as regras da spec §5.6)
- Modify: `store/etiquetas-privacidade.md` (o "conteúdo do utilizador" passa a incluir respostas, objetivos, contagens e cápsulas; nenhuma categoria nova de dados, sem rastreio)
- Modify: `store/textos-pt.md` (descrição longa com um parágrafo para as três funcionalidades, dentro dos 4000; "Novidades desta versão"; notas para a revisão da Apple: como testar perguntas e cápsulas com as contas de teste)
- Modify: `docs/lancamento.md` (passos da secção abaixo)

- [ ] **Step 1:** Editar os quatro ficheiros.
- [ ] **Step 2:** `npm run store:verificar` → sem erros (limites de caracteres e coerência); `node store/contar-textos.mjs` mostra a descrição longa ≤ 4000.
- [ ] **Step 3:** Confirmar que nada fora de `store/` e `docs/` mudou nesta tarefa (`git status`).
- [ ] **Step 4:** Commit `"Lojas: privacidade e textos com perguntas, objetivos e cápsulas"`.

**Passos de publicação — para o controlador, não para quem implementa** (depois de todas as tarefas aprovadas e com `npm run db:test`, `npm run fn:test`, `cd mobile && npm run typecheck && npx jest && npm run visual` a passar no ramo):

1. Aplicar ao projeto `hbolsyoibrzszpcizzkm`, por esta ordem e uma de cada vez, verificando cada uma antes da seguinte: `20261218000100_questions.sql`, `20261218000200_questions_seed.sql`, `20261218000300_goals_countdowns.sql`, `20261218000400_time_capsules.sql`. Depois correr os avisos do Supabase (advisors de segurança e desempenho) e confirmar que não há novos.
2. Só depois das migrações, publicar `send-notifications` (textos novos e chamada a `create_capsule_notices`); confirmar nos registos que a execução seguinte do cron responde `ok`.
3. Verificação rápida com SQL: `select deck, count(*) from questions group by deck` (15/15/15/15/15/26/60).
4. Regenerar o site da política (`npm run store:site`) e republicar no Netlify (`https://between-us-and-beyond.netlify.app/`); regenerar o PDF da política pelo processo usado da última vez (não há script para isso no repositório).
5. Avisar o Roberto para o build iOS de domingo: `cd mobile && eas build -p ios --profile production` e `eas submit -p ios`.

---

## Rulings (ambiguidades da spec resolvidas aqui)

- **`question_answers.question_id` sem `on delete restrict`** (NO ACTION): bloqueia na mesma apagar uma pergunta com respostas, mas é verificada no fim da instrução, por isso apagar um espaço (limpeza diária) em cascata não falha por ordem das cascatas. Teste `limpeza_apaga_espaco_com_respostas`.
- **Pergunta nossa de quem sai:** sem respostas apaga-se; com respostas do par fica, com `author_id = null`, para o par não perder a resposta dele.
- **"Até ao dia seguinte" no servidor** conta-se em UTC (`(now() at time zone 'utc')::date + 1`), na política e em `answer_question`; a app filtra pela data local.
- **Respondidas** mostra as minhas respostas mesmo a perguntas desativadas (`question_answers_list` devolve o texto da pergunta). Responder/editar uma pergunta desativada não é possível.
- **`export_my_data`** leva o texto da pergunta em todas as minhas respostas (as globais não são segredo), não só nas perguntas nossas.
- **Escritas em espaço fechado** (perguntas nossas, objetivos, contagens) recusadas com `space_closed` por trigger, como o diário.
- **`nos_summary()`** tem a assinatura final desde a Task 1 (zeros para o que ainda não existe), para cada fase só substituir o corpo.
- **Aviso `capsule_ready`:** função própria `create_capsule_notices(p_now)` chamada por `send-notifications` a seguir a `create_reminders`, às 9h locais de quem recebe; coluna `ready_notified_at` evita repetidos; uma falha não pára os avisos do diário.
- **Apagar uma cápsula** é possível enquanto não foi aberta (mesmo já pronta); **editar** só enquanto não está pronta para quem recebe.
- **`capsule_opened`** guarda o nome de quem abriu em `author_name`/`author_pronoun`, para as regras existentes de tirar o nome ao sair ou apagar a conta funcionarem sem mudanças.
- **Toque nos avisos:** `partner_answered`/`answers_revealed` levam `question_id` (só o id) e abrem a pergunta; os das cápsulas abrem a lista.
- **29 de fevereiro** anual num ano comum conta para 1 de março.
- **Desfoque das respostas:** o `Escondido` do diário passa a `mobile/src/ui/TextoEscondido.tsx` e é usado pelos dois.
