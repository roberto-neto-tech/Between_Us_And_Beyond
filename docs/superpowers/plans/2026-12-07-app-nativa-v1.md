# Between Us and Beyond v1 (lojas) — plano de construção

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir a v1 da app nativa (contas, par, Diário a dois às cegas, Momentos, Nós, sair/apagar conta, migração dos dados do Roberto e da Marina) e deixá-la pronta e aprovada na App Store e no Google Play.

**Architecture:** Supabase (Postgres com RLS, Auth, Storage, Edge Functions) em `supabase/`; app Expo + Expo Router + TypeScript em `mobile/`. O diário não é legível diretamente pelo cliente: só por funções `security definer` que aplicam a regra às cegas no servidor. Avisos passam por uma tabela `avisos` esvaziada por uma Edge Function que chama o Expo Push.

**Tech Stack:** Supabase (Postgres 16+), Deno Edge Functions, Expo SDK (a mais recente estável na altura do scaffold), Expo Router, TypeScript, `@supabase/supabase-js`, `expo-notifications`, `expo-apple-authentication`, `expo-web-browser`, `expo-image-picker`, `expo-image-manipulator`, `expo-blur`, `expo-sharing`, `expo-file-system`, `jszip`, `@react-native-async-storage/async-storage`, `@expo-google-fonts/{caveat,onest,bricolage-grotesque}`, Jest (`jest-expo`) + `@testing-library/react-native`, Playwright (screenshots).

**Spec:** `docs/superpowers/specs/2026-12-07-app-nativa-v1-design.md` (validado pela Marina e pelo Roberto). A v1.1 (Intimidade) terá um plano próprio.

## Global Constraints

- Todo o texto visível em **português de Portugal**; mensagens de erro dizem o que fazer, sem pedir desculpa.
- `src/app.html`, `test/`, `.claude/commands/publicar.md` e `package.json` da raiz **não mudam de comportamento** (só se acrescentam scripts novos).
- Avisos (push) **nunca** incluem texto escrito pelo utilizador (diário, momentos).
- Diário: escrever no máximo **7 dias para trás**, nunca no futuro, na data local de quem escreve (`perfis.fuso`); texto 1–2000 caracteres depois de `trim`; revelado fica revelado.
- Lembrete por defeito **21:00**, ativo por defeito.
- Código de convite: **6 caracteres** do alfabeto `ABCDEFGHJKMNPQRSTUVWXYZ23456789`.
- Fotos: largura máx. **1600 px**, JPEG qualidade **0,8**, máx. **10 por momento**, bucket privado `fotos`, caminho `{espaco_id}/{autor_id}/{uuid}.jpg`.
- Entrar com email (código de 6 dígitos), Apple e Google. "Apagar a minha conta" dentro da app.
- `espacos.plano` existe com valor por defeito `'gratis'`; nenhuma lógica de pagamento.
- Supabase na região UE (`eu-central-1`, Frankfurt).
- **Regras de pormenor (pedidas pelo Roberto):** ícones sempre desenhados em SVG (`Icone`), nunca letras como "+", "›" ou emojis a fazer de ícone; tudo o que é ícone, inicial ou número dentro de uma caixa é centrado pela caixa (flex), nunca por `padding`/`lineHeight` à mão; a ação principal fica no cabeçalho (`BotaoIcone` 40×40), nunca um botão a flutuar por cima do conteúdo; texto nunca cortado com reticências em ecrãs de 375 pt; alvos de toque ≥ 44 pt; `eu`/`par` só como marcadores (avatares, pontos, bordas) — texto colorido usa `euTexto`/`parTexto`. Os ecrãs só usam os componentes de `mobile/src/ui/` para estes elementos. `npm run visual` (Task 8c) tem de passar sem problemas antes de cada commit de ecrã.
- **Visual:** cores só via `useTema()` (nunca hexadecimais nos ecrãs); medidas só via `esp`, `raio`, `tipo`, `alt` de `mobile/src/design.ts` (grelha de 8). Letra Plus Jakarta Sans; Caveat nos textos do diário. Cada tarefa de ecrã (9–14) termina com screenshots (web, 390×844) no tema por defeito claro e escuro e num segundo tema, revistos contra `docs/visual/` (alinhamentos, contraste, espaçamentos).
- Letra manuscrita Caveat nos textos do diário; crédito "Feita pela Marina e pelo Roberto" em Nós → Sobre.
- Nome da app: *Between Us and Beyond* (en) / *Entre Nós e Mais Além* (pt); por baixo do ícone *Between Us* / *Entre Nós*; identificador `com.betweenusandbeyond.app`; esquema `betweenus`.
- Identificadores do domínio em português (tabelas, funções SQL, ficheiros de ecrãs), como no resto do projeto.

## Review Focus

1. **Meia-noite e fusos:** alguém escreve às 00:30 em Nova Iorque com o par em Lisboa — o dia é o dia local de quem escreve, e o limite de 7 dias conta-se nesse fuso. Teste na Task 3 (`fuso_define_o_dia`).
2. **Espaço só com uma pessoa:** antes de o par entrar, o diário e os momentos funcionam e o ecrã mostra o convite em vez de erros. Testes nas Tasks 3 (`sozinho_pode_escrever`) e 11 (`DiarioSemPar`).
3. **Códigos de convite errados:** código do próprio espaço, de espaço cheio, de espaço fechado, com minúsculas/espaços — mensagens claras e `trim`/maiúsculas aceites. Testes na Task 2.
4. **Sem rede ao gravar o diário:** o texto não se perde (fica em rascunho local) e aparece "Sem ligação. O teu texto ficou guardado; tenta outra vez." Teste na Task 11 (`rascunho_sobrevive_a_erro`).
5. **Fotos grandes/HEIC e falha a meio do envio:** fotos do iPhone (HEIC, 12 MP) são convertidas; se um envio falhar o momento não é gravado com fotos em falta e as já enviadas são removidas. Teste na Task 12 (`envio_falhado_limpa`).

---

## Fase A — Base de dados (`supabase/`)

### Task 1: Ambiente de testes da base de dados

Os testes correm num Postgres local descartável com um "shim" que imita as partes do Supabase usadas (esquemas `auth` e `storage`, papéis `anon`/`authenticated`/`service_role`). Não depende de Docker.

**Files:**
- Create: `supabase/config.toml` (via `npx supabase init`, `project_id = "between-us-and-beyond"`)
- Create: `supabase/tests/shim.sql`, `supabase/tests/helpers.sql`, `supabase/tests/run.mjs`, `supabase/tests/000_smoke.test.sql`
- Modify: `package.json` (raiz) — script `"db:test": "node supabase/tests/run.mjs"`

**Interfaces:**
- Produces: `npm run db:test [-- <filtro>]`; em SQL de teste: `tests.como(uid uuid)` (muda para papel `authenticated` com `request.jwt.claims = {"sub": uid}`), `tests.como_servico()`, `tests.utilizador(email text, nome text, tratamento text default 'ele') returns uuid` (cria `auth.users` + `perfis`, a partir da Task 2), `tests.erro(sql text, padrao text)` (falha se o `sql` não levantar exceção cuja mensagem satisfaça `like padrao`; para códigos da app o padrão é o próprio código).

- [ ] **Step 1:** `shim.sql` cria: papéis `anon`, `authenticated`, `service_role` (nologin, `service_role` com `bypassrls`); `auth.users(id uuid pk, email text)`; `auth.uid()` = `(nullif(current_setting('request.jwt.claims', true),'')::json->>'sub')::uuid`; `storage.objects(id uuid pk default gen_random_uuid(), bucket_id text, name text, owner uuid)` com RLS ativo; `storage.foldername(name text) returns text[]` = `string_to_array(name,'/')` sem o último elemento; extensão `pgcrypto`.
- [ ] **Step 2:** `run.mjs`: descobre o `bindir` (`PG_BIN` ou `pg_config --bindir`); cria cluster temporário em `os.tmpdir()` com `initdb` (se `process.getuid()===0`, corre os binários com `runuser -u postgres --` e dá a pasta ao utilizador `postgres`); arranca `postgres -k <tmp> -c listen_addresses=''`; para cada `*.test.sql` (filtrado pelo argumento) cria uma base nova, aplica `shim.sql`, todas as `supabase/migrations/*.sql` por ordem, `helpers.sql`, e o teste com `psql -v ON_ERROR_STOP=1`; imprime `ok`/`FALHOU <ficheiro>` e sai com código ≠ 0 se algum falhar; desliga o cluster no fim (também em erro).
- [ ] **Step 3:** `000_smoke.test.sql`: `do $$ begin assert auth.uid() is null; perform tests.como('00000000-0000-0000-0000-000000000001'); assert auth.uid() = '00000000-0000-0000-0000-000000000001'; end $$;`
- [ ] **Step 4:** Run `npm run db:test` → Expected: `ok 000_smoke.test.sql`, código 0.
- [ ] **Step 5:** Commit `"Base de dados: ambiente de testes local"`.

### Task 2: Perfis, espaços e convite

**Files:**
- Create: `supabase/migrations/20261208000100_perfis_espacos.sql`
- Test: `supabase/tests/010_espacos.test.sql`

**Interfaces:**
- Produces (tabelas):
  - `perfis(user_id uuid pk → auth.users on delete cascade, nome text not null check 1–40 após trim, tratamento text not null check in ('ele','ela','neutro'), fuso text not null default 'Europe/Lisbon', lembrete_ativo bool not null default true, lembrete_hora time not null default '21:00', ultimo_lembrete date, criado_em timestamptz default now())`
  - `espacos(id uuid pk default gen_random_uuid(), codigo text unique not null, inicio_relacao date, plano text not null default 'gratis' check in ('gratis','pago'), fechado bool not null default false, nome text check (nome is null or char_length(btrim(nome)) between 1 and 30), icone_emoji text check (char_length(icone_emoji) <= 16), icone_cor text check (icone_cor in ('ambar','coral','rosa','lilas','azul','menta','verde','cinza')), icone_foto text, criado_em)` — `nome` null = nome da app na língua de cada um
  - `membros(espaco_id uuid → espacos on delete cascade, user_id uuid → auth.users on delete cascade, estado text not null check in ('ativo','arquivado','saiu'), entrou_em timestamptz default now(), primary key(espaco_id,user_id))` + índice único parcial `(user_id) where estado='ativo'`
  - `dispositivos(token text pk, user_id uuid → auth.users on delete cascade, plataforma text check in ('ios','android','web'), atualizado_em)`
- Produces (funções, `security definer`, `set search_path = public`):
  - `meu_espaco() returns uuid` — espaço `ativo` do utilizador ou null.
  - `sou_membro(p_espaco uuid) returns bool` — `ativo` ou `arquivado`.
  - `par_de(p_espaco uuid, p_user uuid) returns uuid` — o outro membro (qualquer estado) ou null.
  - `guardar_perfil(p_nome text, p_tratamento text, p_fuso text) returns perfis` — insere ou atualiza o próprio; `p_fuso` inválido (não existe em `pg_timezone_names`) → `'fuso_invalido'`.
  - `criar_espaco() returns espacos`
  - `entrar_espaco(p_codigo text) returns espacos`
- Erros (sempre `raise exception '<codigo>'`): `sem_perfil`, `ja_tem_par`, `codigo_invalido`, `espaco_cheio`, `proprio_espaco`, `fuso_invalido`.
- RLS: `perfis` select se `user_id = auth.uid()` ou existe um espaço onde `perfis.user_id` é membro e `sou_membro(espaco)` é verdade para quem lê; insert/update só o próprio. `espacos` select se `sou_membro(id)`; update só por membro ativo (`id = meu_espaco()`) e só das colunas `inicio_relacao, nome, icone_emoji, icone_cor, icone_foto` (política + `grant update (…)` dessas colunas); `icone_foto` tem de começar por `id || '/'`. `membros` select se `sou_membro(espaco_id)`; sem insert/update/delete diretos. `dispositivos` CRUD só `user_id = auth.uid()`.

Regras de `criar_espaco`: sem perfil → `sem_perfil`; se tem espaço ativo com dois membros ativos → `ja_tem_par`; se tem espaço ativo só seu e não fechado → devolve esse (idempotente); se o espaço ativo está fechado → passa-o a `arquivado` e cria um novo. Código gerado aleatório no alfabeto dos Global Constraints, repete se colidir.

Regras de `entrar_espaco`: normaliza `upper(regexp_replace(p_codigo,'\s','','g'))`; não existe ou `fechado` → `codigo_invalido`; é o espaço ativo do próprio → `proprio_espaco`; já tem 2 membros → `espaco_cheio`; se quem entra tem espaço ativo com par → `ja_tem_par`; se tem espaço ativo sozinho → esse passa a `arquivado`; insere `membros(... 'ativo')`.

- [ ] **Step 1: Testes** em `010_espacos.test.sql` (cada um num bloco `do $$ … $$` com `assert`):
  - `criar_e_entrar`: R cria espaço → código com 6 caracteres do alfabeto; M entra com `lower(codigo) || ' '` → os dois `ativo`, `par_de(e, R) = M`.
  - `criar_e_idempotente`: R chama `criar_espaco()` duas vezes → mesmo id.
  - `terceiro_nao_entra`: X com o código → `espaco_cheio`.
  - `proprio_codigo`: R com o próprio código → `proprio_espaco`.
  - `codigo_inexistente`: `'ZZZZZZ'` → `codigo_invalido`.
  - `sozinho_entra_noutro`: X cria espaço sozinho, depois entra no espaço de Y → espaço antigo de X `arquivado`, novo `ativo`.
  - `sem_perfil`: utilizador sem perfil → `criar_espaco()` dá `sem_perfil`.
  - `estranho_nao_le`: X (sem relação) não vê linhas de `espacos`, `membros` nem o perfil de R.
  - `nome_do_espaco`: M muda `nome` para 'Nosso Caminho' → R vê-o; 31 caracteres → erro de check; X não consegue atualizar (0 linhas); R não consegue mudar `plano` nem `codigo` (permissão negada).
  - `fuso_invalido`: `guardar_perfil('R','ele','Marte/Base')` → `fuso_invalido`.
- [ ] **Step 2:** `npm run db:test -- 010` → FALHA (tabelas não existem).
- [ ] **Step 3:** Escrever a migração (tabelas, índices, RLS, funções, `grant execute` a `authenticated` nas RPCs; `revoke` de `public`).
- [ ] **Step 4:** `npm run db:test -- 010` → ok. Acrescentar `tests.utilizador(...)` a `helpers.sql`.
- [ ] **Step 5:** Commit `"Base de dados: perfis, espaços e convite"`.

### Task 3: Diário a dois às cegas

**Files:**
- Create: `supabase/migrations/20261208000200_diario.sql`
- Test: `supabase/tests/020_diario.test.sql`

**Interfaces:**
- Consumes: `meu_espaco()`, `sou_membro()`, `par_de()`, `perfis.fuso`.
- Produces:
  - `diario(id uuid pk, espaco_id uuid → espacos on delete cascade, autor_id uuid → auth.users on delete set null, dia date not null, texto text, apagado bool not null default false, sempre_visivel bool not null default false, criado_em, atualizado_em, unique(espaco_id, autor_id, dia), check (apagado or char_length(btrim(texto)) between 1 and 2000))` — RLS ativo **sem nenhuma política** e `revoke all` de `anon, authenticated`.
  - `avisos(id bigserial pk, para uuid → auth.users on delete cascade, tipo text check in ('par_escreveu','revelado','lembrete'), dados jsonb not null default '{}', criado_em, enviado_em timestamptz, erro text)` — RLS sem políticas, sem acesso do cliente.
  - `escrever_diario(p_dia date, p_texto text) returns void`
  - `dias_diario(p_espaco uuid default null, p_antes date default null, p_limite int default 40, p_procura text default null) returns table(dia date, meu_texto text, par_escreveu bool, par_texto text, par_apagado bool)`
  - `estatisticas_diario(p_espaco uuid default null) returns table(dias_juntos int)`
- Erros: `sem_espaco`, `espaco_fechado`, `dia_fora_do_limite`, `texto_vazio`, `texto_longo`.

Regras:
- `escrever_diario`: `hoje := (now() at time zone perfis.fuso)::date`; `p_dia` fora de `[hoje-7, hoje]` → `dia_fora_do_limite`; upsert por `(espaco, autor, dia)`. Só na **primeira** gravação do dia insere um aviso para o par (se existir e estiver ativo): `revelado` se o par já tinha escrito nesse dia, senão `par_escreveu`; `dados = {"autor_nome", "autor_tratamento", "dia"}`. Nunca põe o texto em `dados`.
- `dias_diario`: espaço = `coalesce(p_espaco, meu_espaco())`, tem de passar `sou_membro`; devolve dias com alguma entrada `< coalesce(p_antes, 'infinity')`, mais recentes primeiro, até `least(p_limite,100)`. `par_texto` só é devolvido quando a entrada do par não está apagada **e** (eu tenho entrada não apagada nesse dia **ou** a do par é `sempre_visivel`); caso contrário null. `par_escreveu` = existe entrada do par não apagada. `p_procura` filtra (ilike, sem acentos não é preciso) sobre `meu_texto` e sobre `par_texto` **só quando visível**.
- `estatisticas_diario`: dias em que os dois têm entrada não apagada.

- [ ] **Step 1: Testes** (`020_diario.test.sql`), com R e M no mesmo espaço:
  - `as_cegas`: M escreve hoje "segredo" → para R: `par_escreveu = true`, `par_texto is null`; R escreve → `par_texto = 'segredo'`.
  - `cliente_nao_le_tabela`: como R, `select * from diario` levanta permissão negada (usar `tests.erro(..., 'permission denied%')` com `like`).
  - `procura_nao_revela`: com o dia de M ainda às cegas, `dias_diario(p_procura => 'segredo')` como R devolve 0 linhas.
  - `limite_7_dias`: `hoje-7` aceite; `hoje-8` e `hoje+1` → `dia_fora_do_limite`.
  - `fuso_define_o_dia`: perfil de R com `fuso='Pacific/Kiritimati'` (UTC+14) aceita `(now() at time zone 'Pacific/Kiritimati')::date` mesmo quando em Lisboa ainda é o dia anterior.
  - `texto_vazio`: `'   '` → `texto_vazio`; 2001 caracteres → `texto_longo`.
  - `editar_nao_avisa`: primeira gravação cria 1 aviso `par_escreveu` para M com `dados` sem a chave do texto (`not (dados::text like '%segredo%')`); segunda gravação do mesmo dia não cria outro.
  - `aviso_revelado`: M escreve primeiro, R escreve depois → aviso para M do tipo `revelado`.
  - `sempre_visivel`: entrada importada de M com `sempre_visivel = true` num dia sem entrada de R → R vê `par_texto`.
  - `sozinho_pode_escrever`: R sozinho num espaço sem par escreve → sem erro, sem aviso, `par_escreveu = false`.
  - `estranho_bloqueado`: X chama `dias_diario(p_espaco => espaco_de_R)` → erro `sem_espaco`.
  - `contador`: 2 dias com os dois + 1 só com R → `dias_juntos = 2`.
- [ ] **Step 2:** `npm run db:test -- 020` → FALHA.
- [ ] **Step 3:** Migração com tabelas, funções e grants.
- [ ] **Step 4:** `npm run db:test` → tudo ok.
- [ ] **Step 5:** Commit `"Base de dados: diário a dois às cegas"`.

### Task 4: Momentos e fotos

**Files:**
- Create: `supabase/migrations/20261208000300_momentos.sql`
- Test: `supabase/tests/030_momentos.test.sql`

**Interfaces:**
- Produces:
  - `momentos(id uuid pk default gen_random_uuid(), espaco_id uuid → espacos on delete cascade, autor_id uuid not null → auth.users on delete cascade, titulo text not null check 1–120, dia date not null, categoria text check ≤40, local text check ≤120, texto text check ≤5000, fotos text[] not null default '{}' check cardinality ≤10, extra jsonb not null default '{}', legado_id text, criado_em, atualizado_em, unique(espaco_id, legado_id))`
  - Bucket `fotos` (privado) criado na migração com `insert into storage.buckets … on conflict do nothing` — no shim acrescentar `storage.buckets(id text pk, name text, public bool)`.
- RLS `momentos`: select `sou_membro(espaco_id)`; insert `autor_id = auth.uid() and espaco_id = meu_espaco()`; update/delete `autor_id = auth.uid() and espaco_id = meu_espaco()`; `fotos` de cada elemento tem de começar por `espaco_id || '/' || autor_id || '/'` (check via trigger `momentos_fotos_validas`).
- RLS `storage.objects` (bucket `fotos`): select `sou_membro((storage.foldername(name))[1]::uuid)`; insert/update/delete `(storage.foldername(name))[2] = auth.uid()::text and (storage.foldername(name))[1]::uuid = meu_espaco()`.

- [ ] **Step 1: Testes:** `par_ve`: M vê o momento de R. `par_nao_edita`: update/delete de M no momento de R afeta 0 linhas. `estranho_nao_ve`: X vê 0. `max_fotos`: 11 fotos → erro de check. `foto_de_outro_caminho`: R grava foto `'<espaco>/<M>/x.jpg'` → erro. `storage_par_le`: M lê objeto `'<espaco>/<R>/a.jpg'`; X não. `storage_so_na_pasta_propria`: M não consegue inserir em `'<espaco>/<R>/b.jpg'`.
- [ ] **Step 2:** `npm run db:test -- 030` → FALHA.
- [ ] **Step 3:** Migração.
- [ ] **Step 4:** `npm run db:test` → ok.
- [ ] **Step 5:** Commit `"Base de dados: momentos e fotos"`.

### Task 5: Exportar, sair do espaço e lembretes

**Files:**
- Create: `supabase/migrations/20261208000400_saida_lembretes.sql`
- Test: `supabase/tests/040_saida.test.sql`, `supabase/tests/050_lembretes.test.sql`

**Interfaces:**
- Produces:
  - `exportar_meus_dados() returns jsonb` — `{"perfil": {nome, tratamento}, "diario": [{espaco_id, dia, texto}], "momentos": [{id, espaco_id, titulo, dia, categoria, local, texto, fotos, extra}]}` só com o que é do próprio, em todos os espaços onde é membro.
  - `sair_do_espaco_bd(p_user uuid, p_espaco uuid) returns void` — **só `service_role`** (`revoke` de `authenticated`): entradas do diário do utilizador nesse espaço → `texto = null, apagado = true`; apaga os seus momentos; se `espacos.icone_foto` está na pasta do utilizador passa a null; `membros.estado = 'saiu'`; `espacos.fechado = true`; apaga avisos pendentes para o par que digam respeito a esse utilizador.
  - `criar_lembretes(p_agora timestamptz) returns int` — **só `service_role`**: para cada perfil com `lembrete_ativo`, membro ativo de espaço não fechado, `(p_agora at time zone fuso)::time >= lembrete_hora`, `ultimo_lembrete is distinct from` dia local, e sem entrada no diário nesse dia local → insere aviso `lembrete` com `dados = {"par_nome","par_tratamento"}` (nulls se sem par) e atualiza `ultimo_lembrete`. Devolve quantos criou.
- Também: `escrever_diario` passa a recusar `espaco_fechado` (já previsto na Task 3; confirmar teste aqui).

- [ ] **Step 1: Testes `040_saida`:** `exporta_so_o_meu` (não contém textos de M). `sair_apaga_o_meu`: depois de `sair_do_espaco_bd(R, e)` M vê os dias com `par_apagado = true`, `par_texto` null, e os momentos de R desapareceram; os de M continuam. `fechado_nao_escreve`: M → `escrever_diario` dá `espaco_fechado`; M ainda pode criar momentos. `fechado_nao_aceita_convite`: X com o código → `codigo_invalido`. `cliente_nao_chama`: R como `authenticated` a chamar `sair_do_espaco_bd` → permissão negada. `novo_espaco_arquiva`: M chama `criar_espaco()` → antigo `arquivado`, `dias_diario(p_espaco => antigo)` continua a funcionar para M.
- [ ] **Step 2: Testes `050_lembretes`:** fixar `p_agora = '2026-12-08 21:05:00+00'`; R (Lisboa, 21:00) sem entrada → 1 aviso; segunda chamada → 0; M com entrada hoje → 0; perfil com `lembrete_ativo=false` → 0; às 20:59 locais → 0.
- [ ] **Step 3:** `npm run db:test -- 040 050` → FALHA.
- [ ] **Step 4:** Migração.
- [ ] **Step 5:** `npm run db:test` → ok. Commit `"Base de dados: exportação, saída e lembretes"`.

### Task 6: Edge Functions (avisos, sair, apagar conta)

**Files:**
- Create: `supabase/functions/_shared/textos.ts`, `supabase/functions/_shared/textos.test.ts`
- Create: `supabase/functions/enviar-avisos/index.ts`, `supabase/functions/sair-do-espaco/index.ts`, `supabase/functions/apagar-conta/index.ts`
- Create: `supabase/migrations/20261208000500_agendamento.sql` (pg_cron + pg_net: chamar `enviar-avisos` a cada minuto; URL e chave lidas de `vault` — segredos `url_funcoes` e `chave_servico`, criados à mão no projeto, ver Task 17). Todo o conteúdo dentro de `do $$ begin if exists (select 1 from pg_available_extensions where name = 'pg_cron') then … end if; end $$` para o ambiente de testes local (sem pg_cron) continuar a aplicar as migrações.
- Modify: `package.json` (raiz) — `"fn:test": "npx -y deno test supabase/functions"`

**Interfaces:**
- Produces `textos.ts`:
  - `type Tratamento = 'ele' | 'ela' | 'neutro'`
  - `textoAviso(tipo: 'par_escreveu'|'revelado'|'lembrete', dados: Record<string, unknown>): { title: string; body: string }`
  - Copy exata: título sempre `"Diário a dois"`. `par_escreveu`: ele `"O {nome} já escreveu a dele 💛"`, ela `"A {nome} já escreveu a dela 💛"`, neutro `"{nome} já escreveu a de hoje 💛"`. `revelado`: `"Já podes ver o que o {nome} escreveu ❤"` / `"… a {nome} …"` / `"Já podes ver o que {nome} escreveu ❤"`. `lembrete`: ele `"O que amaste hoje no {nome}?"`, ela `"… na {nome}?"`, neutro `"O que amaste hoje em {nome}?"`, sem par `"Escreve a particularidade de hoje ✍️"`.
- `enviar-avisos` (POST, só com a chave de serviço): chama `criar_lembretes(now())`; lê até 100 `avisos` com `enviado_em is null and erro is null` + `dispositivos` do destinatário; envia em lote para `https://exp.host/--/api/v2/push/send` (`{to, title, body, data: {tipo, dia}}`, `sound: 'default'`); marca `enviado_em`; em `DeviceNotRegistered` apaga o token; aviso sem dispositivos → `enviado_em = now()`, `erro = 'sem_dispositivo'`.
- `sair-do-espaco` (POST, JWT do utilizador): obtém `user` do JWT e `meu_espaco()`; lista e apaga em `storage` tudo em `{espaco}/{user}/`; chama `sair_do_espaco_bd`. Resposta `{ok: true}`; sem espaço → 409 `{erro: 'sem_espaco'}`.
- `apagar-conta` (POST, JWT): para cada espaço onde é membro (não `saiu`) faz o mesmo que `sair-do-espaco`; depois `auth.admin.deleteUser(user.id)`. Resposta `{ok: true}`.

- [ ] **Step 1: Testes `textos.test.ts`:** as 10 combinações acima com `assertEquals`; e `nunca_tem_texto`: `textoAviso('par_escreveu', {autor_nome:'Marina', autor_tratamento:'ela', texto:'segredo'}).body` não contém `"segredo"`.
- [ ] **Step 2:** `npm run fn:test` → FALHA.
- [ ] **Step 3:** Implementar `textos.ts` e as três funções (cliente Supabase com `SUPABASE_SERVICE_ROLE_KEY`; validar JWT com `auth.getUser(token)`).
- [ ] **Step 4:** `npm run fn:test` → ok; `npx -y deno check supabase/functions/*/index.ts` → sem erros.
- [ ] **Step 5:** Commit `"Funções: avisos, sair do espaço e apagar conta"`.

---

## Fase B — App (`mobile/`)

### Task 7: Projeto Expo, tema, textos e género

**Files:**
- Create: `mobile/` via `npx create-expo-app@latest mobile --template blank-typescript`, depois Expo Router (`npx expo install expo-router …`, `"main": "expo-router/entry"`)
- Create: `mobile/src/tema.ts`, `mobile/src/textos/pt.ts`, `mobile/src/textos/index.ts`, `mobile/src/lib/genero.ts`, `mobile/src/lib/datas.ts`
- Test: `mobile/src/lib/genero.test.ts`, `mobile/src/lib/datas.test.ts`
- Modify: `CLAUDE.md` — nova secção "App nativa (`mobile/` + `supabase/`)" com comandos (`npm run db:test`, `npm run fn:test`, `cd mobile && npm test`, `npx expo start`) e a regra de que a app atual continua a ser `src/app.html`.
- Modify: `.gitignore` — `mobile/node_modules`, `mobile/.expo`, `mobile/dist`, `supabase/.temp`

**Interfaces:**
- Produces:
  - `tema.ts`: `cores.claro`/`cores.escuro` com `fundo`, `cartao`, `texto`, `suave`, `eu` (azul `#3B6FD6`), `par` (rosa `#D9577F`), `destaque` (âmbar `#E8A33D`), `perigo`; `fontes = {display:'BricolageGrotesque_700Bold', corpo:'Onest_400Regular', corpoForte:'Onest_600SemiBold', mao:'Caveat_500Medium'}`; `useTema(): {c: typeof cores.claro, f: typeof fontes, escuro: boolean}` (segue o sistema).
  - `t(chave: ChaveTexto, vars?: Record<string,string|number>): string` com `{var}` substituído; `ChaveTexto = keyof typeof pt`. `pt.nomeApp = 'Entre Nós e Mais Além'`. `SUGESTOES_NOME = ['Nosso Caminho','Entre Nós','Nós Dois','A Nossa História','O Nosso Cantinho','Lado a Lado','Só Nosso']` (inglês entra na v2, já previsto: `en.ts` com `nomeApp = 'Between Us and Beyond'` e as sugestões EN da spec 5.11).
  - `genero.ts`: `em(nome: string, t: Tratamento): string` → `"no Roberto"|"na Marina"|"em Alex"`; `perguntaDiario(nome, t)` → `"O que amaste hoje no Roberto?"`; `oA(nome, t)` → `"o Roberto"|"a Marina"|"Alex"`.
  - `datas.ts`: `hojeLocal(): string` (`AAAA-MM-DD` no fuso do aparelho), `diasAtras(dia: string, hoje: string): number`, `podeEscrever(dia: string, hoje: string): boolean` (0–7), `fusoAparelho(): string` (`Intl.DateTimeFormat().resolvedOptions().timeZone`), `formatarDia(dia: string): string` → `"5 dez"`, `mesAno(dia)` → `"Dezembro 2026"`.
  - `mobile/package.json` scripts: `test` (jest com preset `jest-expo`), `typecheck` (`tsc --noEmit`), `lint` (`expo lint`).

- [ ] **Step 1: Testes:** `genero.test.ts` (3 tratamentos × `em`, `perguntaDiario`, `oA`); `datas.test.ts`: `podeEscrever('2026-12-01','2026-12-08') === true`, `('2026-11-30','2026-12-08') === false`, `('2026-12-09','2026-12-08') === false`; `mesAno('2026-12-05') === 'Dezembro 2026'`.
- [ ] **Step 2:** `cd mobile && npm test` → FALHA.
- [ ] **Step 3:** Implementar; carregar fontes em `app/_layout.tsx` com `useFonts` e ecrã simples com `t('nomeApp')`.
- [ ] **Step 4:** `npm test && npm run typecheck` → ok; `npx expo export -p web` termina sem erros.
- [ ] **Step 5:** Commit `"App: projeto Expo, tema, textos e género"`.

### Task 8: Ligação ao Supabase e camada de dados

**Files:**
- Create: `mobile/src/lib/supabase.ts`, `mobile/src/api/tipos.ts`, `mobile/src/api/index.ts`, `mobile/src/api/supabase.ts`, `mobile/src/api/erros.ts`
- Test: `mobile/src/api/erros.test.ts`
- Create: `mobile/.env.example` (`EXPO_PUBLIC_SUPABASE_URL=`, `EXPO_PUBLIC_SUPABASE_ANON_KEY=`, `EXPO_PUBLIC_DEMO=0`)

**Interfaces:**
- Produces `tipos.ts`: `Perfil {userId, nome, tratamento, fuso, lembreteAtivo, lembreteHora}`, `Espaco {id, codigo, inicioRelacao: string|null, fechado: boolean, plano: 'gratis'|'pago', nome: string|null, iconeEmoji: string|null, iconeCor: string|null, iconeFoto: string|null}`, `Membro {userId, estado}`, `DiaDiario {dia, meuTexto: string|null, parEscreveu: boolean, parTexto: string|null, parApagado: boolean}`, `Momento {id, autorId, titulo, dia, categoria, local, texto, fotos: string[], extra}`, `NovoMomento = Omit<Momento,'id'|'autorId'>`.
- Produces `api/index.ts` — interface `Api` e `export const api: Api` (escolhe `supabase.ts` ou, com `EXPO_PUBLIC_DEMO=1`, `demo.ts` da Task 16):
  - `sessao(): Promise<{userId: string}|null>`, `aoMudarSessao(cb): () => void`
  - `enviarCodigoEmail(email)`, `confirmarCodigoEmail(email, codigo)`, `entrarComApple()`, `entrarComGoogle()`, `terminarSessao()`
  - `meuPerfil(): Promise<Perfil|null>`, `guardarPerfil(nome, tratamento, fuso): Promise<Perfil>`, `atualizarLembrete(ativo, hora)`
  - `meuEspaco(): Promise<{espaco: Espaco, par: Perfil|null, eu: Perfil}|null>`, `espacosAnteriores(): Promise<Espaco[]>`, `criarEspaco(): Promise<Espaco>`, `entrarEspaco(codigo): Promise<Espaco>`, `definirInicioRelacao(dia|null)`, `atualizarEspaco(campos: Partial<Pick<Espaco,'nome'|'iconeEmoji'|'iconeCor'|'iconeFoto'>>): Promise<Espaco>`
  - `diasDiario(opc: {espacoId?, antes?, procura?}): Promise<DiaDiario[]>`, `escreverDiario(dia, texto): Promise<void>`, `diasJuntos(espacoId?): Promise<number>`
  - `momentos(espacoId?): Promise<Momento[]>`, `guardarMomento(m: NovoMomento & {id?: string}): Promise<Momento>`, `apagarMomento(id)`, `enviarFoto(uriLocal): Promise<string>` (caminho no bucket), `apagarFotos(caminhos: string[])`, `urlsFotos(caminhos): Promise<Record<string,string>>` (URLs assinados, 1 h, em cache em memória até 50 min)
  - `registarDispositivo(token, plataforma)`, `exportarMeusDados(): Promise<unknown>`, `sairDoEspaco()`, `apagarConta()`
- Produces `erros.ts`: `class ErroApp extends Error { codigo: string }`; `traduzirErro(e: unknown): string` → texto PT para cada código das Tasks 2–5 (`codigo_invalido` → `"Esse código não existe. Confirma as letras com o teu par."`, `espaco_cheio` → `"Esse espaço já tem duas pessoas."`, `proprio_espaco` → `"Esse é o teu próprio código. Envia-o ao teu par."`, `ja_tem_par` → `"Já estás num espaço com o teu par."`, `dia_fora_do_limite` → `"Só dá para escrever até 7 dias para trás."`, `texto_vazio` → `"Escreve pelo menos uma palavra."`, `texto_longo` → `"Texto demasiado longo (máx. 2000 caracteres)."`, `espaco_fechado` → `"Este espaço está só para leitura."`, rede (`TypeError: Network request failed`/`fetch failed`) → `"Sem ligação. Tenta outra vez quando tiveres rede."`, desconhecido → `"Algo correu mal. Tenta outra vez."`).
- `lib/supabase.ts`: `createClient` com `AsyncStorage`, `autoRefreshToken`, `persistSession`, `detectSessionInUrl: false`; `AppState` liga/desliga `startAutoRefresh`.
- `entrarComApple`: iOS usa `expo-apple-authentication` + `signInWithIdToken({provider:'apple', token, nonce})` (nonce SHA-256 via `expo-crypto`); Android/web usa OAuth. `entrarComGoogle`: `signInWithOAuth({provider:'google', options:{redirectTo: makeRedirectUri({scheme:'betweenus'}), skipBrowserRedirect:true}})` + `WebBrowser.openAuthSessionAsync` + `exchangeCodeForSession`.

- [ ] **Step 1:** Testes `erros.test.ts`: cada código acima → texto exato; `new TypeError('Network request failed')` → texto de rede; `{message:'qualquer'}` → genérico.
- [ ] **Step 2:** `npm test -- erros` → FALHA.
- [ ] **Step 3:** Implementar `erros.ts`, `tipos.ts`, `api/supabase.ts` (mapeamento snake_case → camelCase; erros PostgREST `message` → `ErroApp(codigo)`), `lib/supabase.ts`.
- [ ] **Step 4:** `npm test && npm run typecheck` → ok.
- [ ] **Step 5:** Commit `"App: ligação ao Supabase e camada de dados"`.

### Task 8b: Design system e temas

**Files:**
- Create: `mobile/src/design.ts`, `mobile/src/temas/predefinidos.ts`, `mobile/src/temas/gerar.ts`, `mobile/src/temas/contraste.ts`, `mobile/src/temas/TemaProvider.tsx`
- Modify: `mobile/src/tema.ts` (passa a reexportar de `temas/`), `mobile/app/_layout.tsx` (envolver em `TemaProvider`; fontes Plus Jakarta Sans 400/500/600/700/800 + Caveat 500/600; tratar erro de `useFonts` e `expo-splash-screen`), `mobile/app/index.tsx`
- Test: `mobile/src/temas/contraste.test.ts`, `mobile/src/temas/gerar.test.ts`, `mobile/src/temas/predefinidos.test.ts`, `mobile/src/temas/TemaProvider.test.tsx`
- Install: `@expo-google-fonts/plus-jakarta-sans`, `expo-linear-gradient`, `expo-splash-screen`; remover `@expo-google-fonts/onest` e `bricolage-grotesque`.

**Interfaces:**
- `design.ts` (igual em todos os temas, de `docs/visual/direcoes.html`): `esp = {xs:4, s:8, m:12, l:16, xl:24, xxl:32, xxxl:48}`; `raio = {chip:999, cartao:16, botao:14, fab:18, icone:10, iconeGrande:22, telefone:40}`; `alt = {botao:48, linha:48, chip:24, barraTabs:72, fab:56, avatar:24}`; `tipo = {titulo:{size:28,weight:'800',letterSpacing:-0.6,lineHeight:31}, tituloM:{22,'800',-0.3}, secao:{16,'700',-0.2}, corpo:{15,'500'}, corpoP:{14,'600'}, meta:{12,'500'}, rotulo:{12,'700',upper,letterSpacing:0.6}, tab:{10,'700'}, numeroGrande:{40,'800',-1}, mao:{21, Caveat 500, lineHeight 25}}`; `fontes = {r:'PlusJakartaSans_400Regular', m:'…_500Medium', sb:'…_600SemiBold', b:'…_700Bold', xb:'…_800ExtraBold', mao:'Caveat_500Medium', maoForte:'Caveat_600SemiBold'}`.
- `Cores` (tipo): `fundo, cartao, texto, suave, linha, linhaForte, destaque, destaqueTexto, sobreDestaque, destaqueSuave, destaqueSombra, eu, par, perigo, barraTabs, foto:[string,string,string]`, e `destaqueGradiente?: [string,string]` (só Lilás).
- `predefinidos.ts`: `TEMAS: TemaDef[]` com `id: 'linho'|'lilas'|'salvia'`, `nome`, `claro: Cores`, `escuro: Cores` — valores exatos das classes `.A/.B/.C` e `.dark` de `docs/visual/direcoes.html`; `TEMA_PADRAO = 'linho'`; `perigo` claro `#C0392B`, escuro `#E5604F`.
- `contraste.ts`: `razao(a, b): number` (WCAG 2.x), `ajustarParaContraste(cor, fundo, min=4.5): string` (escurece/clareia em HSL até atingir `min`).
- `gerar.ts`: `gerarTema({id, nome, base:'quente'|'neutra'|'fria', destaque, eu, par}): TemaDef` — fundos/textos/linhas da base (quente = Linho, neutra = cinzas `#F6F6F7`/`#121212`, fria = Lilás sem gradiente), `destaqueTexto` e `eu`/`par` ajustados com `ajustarParaContraste` contra `cartao` (≥ 4,5) em claro e escuro, `sobreDestaque` = branco ou `#111` conforme contraste, `destaqueSuave` = destaque a 14 % sobre o cartão.
- `TemaProvider`: guarda em AsyncStorage `tema.v1` = `{id, modo:'auto'|'claro'|'escuro', personalizados: TemaPers[]}` (máx. 5); expõe `useTema(): {c: Cores, d: typeof design, f: fontes, escuro, temaId, modo, temas: TemaDef[], definirTema(id), definirModo(m), guardarPersonalizado(p), apagarPersonalizado(id)}`. Tema apagado que estava ativo → volta a `TEMA_PADRAO`. Sem rede/sem AsyncStorage → tema por defeito.

- [ ] **Step 1:** Testes: `razao('#000','#fff') ≈ 21`; `ajustarParaContraste('#FFD54F','#FFFFFF') ` dá razão ≥ 4,5; em todos os `TEMAS` (claro e escuro) `texto`/`cartao` ≥ 7, `suave`/`cartao` ≥ 4,5, `destaqueTexto`/`cartao` ≥ 4,5; `gerarTema` com destaque amarelo-claro produz `destaqueTexto` com ≥ 4,5 em claro e escuro; Provider: `definirTema('salvia')` persiste e sobrevive a remontar; 6.º personalizado é recusado; apagar o ativo volta a `'linho'`.
- [ ] **Step 2–4:** FALHA → implementar → `npm test && npm run typecheck && npm run lint` ok. Se algum valor de `docs/visual/` falhar o contraste, ajustar só esse valor (anotar no relatório).
- [ ] **Step 5:** Commit `"App: design system e temas"`.

### Task 8c: Componentes base e verificação visual automática

**Files:**
- Create: `mobile/src/ui/Icone.tsx` (`react-native-svg`; nomes: `mais`, `seta`, `voltar`, `fechar`, `coracao`, `diario`, `momentos`, `nos`, `foto`, `cadeado`, `definicoes`, `partilhar`, `lixo`, `editar`, `visto`; traço 2, cantos redondos, viewBox 24, desenhados centrados na viewBox), `Botao.tsx` (primário/secundário/perigo, altura 48, raio 14, gradiente quando `c.destaqueGradiente`, estado a carregar), `BotaoIcone.tsx` (40×40, raio 14, ícone 22 centrado, `accessibilityLabel` obrigatório), `Cartao.tsx`, `Chip.tsx` (altura 24), `Avatar.tsx` (inicial centrada; tamanhos 24/32/72), `Linha.tsx` (altura 48, título, valor, `seta`), `Cabecalho.tsx` (ícone do espaço + nome numa linha + `acao?`), `Titulo.tsx` (título 28 + subtítulo), `mobile/app/dev/catalogo.tsx` (todos os componentes, com `?tema=linho|lilas|salvia&modo=claro|escuro`, só em desenvolvimento)
- Create: `mobile/scripts/visual.mjs` + script `"visual"` em `mobile/package.json`: `expo export -p web`, servir `dist`, abrir cada rota indicada (por defeito `/dev/catalogo` e as rotas listadas em `scripts/rotas-visuais.json`) a 375×812 e 430×932, nos 3 temas × claro/escuro, guardar screenshots em `mobile/test-out/visual/` e falhar com lista de problemas: (1) ícone fora do centro da caixa > 0,5 px (elementos com `testID` a começar por `ic-`); (2) texto cortado (largura natural > caixa); (3) sobreposição de texto/botões visíveis; (4) alvo de toque < 44 px; (5) margens laterais ≠ 16 no conteúdo direto do ecrã; (6) contraste de texto < 4,5 (cor calculada vs fundo do antepassado).
- Test: `mobile/src/ui/*.test.tsx` (props, acessibilidade, gradiente só no Lilás), e `node scripts/visual.mjs` num ficheiro com um defeito de propósito (ícone com `paddingTop`) tem de falhar.
- Install: `react-native-svg`, `react-native-web` (já), `playwright` como devDependency (usar o Chromium pré-instalado).

- [ ] **Step 1:** Testes dos componentes e da verificação (o caso com defeito tem de falhar) → FALHA.
- [ ] **Step 2:** Implementar; `npm test && npm run typecheck && npm run lint && npm run visual` ok.
- [ ] **Step 3:** Commit `"App: componentes base e verificação visual"`.

### Task 9: Entrar e primeira vez

**Files:**
- Create: `mobile/app/_layout.tsx` (fornecedores `SessaoProvider`, `EspacoProvider`; redireciona conforme estado), `mobile/app/entrar.tsx`, `mobile/app/primeira-vez/perfil.tsx`, `mobile/app/primeira-vez/espaco.tsx`
- Create: `mobile/src/estado/sessao.tsx`, `mobile/src/estado/espaco.tsx`, `mobile/src/componentes/Botao.tsx`, `mobile/src/componentes/Campo.tsx`, `mobile/src/componentes/Ecra.tsx`
- Test: `mobile/src/estado/rota.test.ts`, `mobile/app/primeira-vez/espaco.test.tsx`

**Interfaces:**
- Consumes: `api` (Task 8).
- Produces: `useSessao(): {userId: string|null, carregando: boolean}`; `useEspaco(): {espaco, eu, par, recarregar(): Promise<void>, carregando}`; `rotaInicial(s: {sessao: boolean, perfil: boolean, espaco: boolean}): '/entrar'|'/primeira-vez/perfil'|'/primeira-vez/espaco'|'/(tabs)/diario'` (puro, testado).
- Ecrãs:
  - `entrar`: título `t('nomeApp')`, subtítulo "O vosso espaço a dois.", botões "Continuar com a Apple" (iOS primeiro), "Continuar com o Google", campo email + "Enviar código" → campo de 6 dígitos + "Entrar". Erros com `traduzirErro`.
  - `primeira-vez/perfil`: "Como te chamas?" (1–40), "Como preferes ser tratado/a?" (Ele / Ela / Neutro, obrigatório), "Continuar" → `guardarPerfil(nome, trat, fusoAparelho())`.
  - `primeira-vez/espaco`: "Criar o nosso espaço" → mostra o código grande + "Enviar ao meu par" (`Share.share({message: "Entra no nosso espaço na app Entre Nós e Mais Além com o código {codigo}"})`) + "Continuar sem esperar"; ou "Tenho um código" → campo (aceita minúsculas/espaços) + "Entrar".

- [ ] **Step 1:** Testes: `rota.test.ts` cobre as 4 combinações. `espaco.test.tsx` (RNTL, `api` mockado): "Tenho um código" com `entrarEspaco` a rejeitar `ErroApp('espaco_cheio')` mostra `"Esse espaço já tem duas pessoas."`; "Criar o nosso espaço" mostra o código devolvido.
- [ ] **Step 2:** `npm test` → FALHA.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test && npm run typecheck` → ok.
- [ ] **Step 5:** Commit `"App: entrar e primeira vez"`.

### Task 10: Separadores e avisos no aparelho

**Files:**
- Create: `mobile/app/(tabs)/_layout.tsx` (Diário · Momentos · Nós, Diário primeiro), `mobile/src/lib/avisos.ts`
- Test: `mobile/src/lib/avisos.test.ts`

**Interfaces:**
- Produces `avisos.ts`: `pedirPermissaoERegistar(): Promise<'ok'|'recusado'|'indisponivel'>` (pede permissão, obtém `getExpoPushTokenAsync({projectId})`, chama `api.registarDispositivo`); `aoTocarAviso(cb: (dados: {tipo: string, dia?: string}) => void): () => void`; `destinoDoAviso(d): string` → `'/(tabs)/diario'` para `par_escreveu`/`revelado`/`lembrete` (puro, testado).
- Comportamento: pedir permissão **depois** de o utilizador gravar a primeira particularidade (não no arranque), com folha "Queres saber quando o teu par escrever?" + "Sim, avisa-me" / "Agora não". Avisos recebidos com a app aberta → recarregam o diário. Ao voltar ao primeiro plano (`AppState` `active`) → recarregar o diário.

- [ ] **Step 1:** Teste `destinoDoAviso` para os 3 tipos e tipo desconhecido → `'/(tabs)/diario'`.
- [ ] **Step 2–4:** FALHA → implementar → `npm test && npm run typecheck` ok.
- [ ] **Step 5:** Commit `"App: separadores e avisos"`.

### Task 11: Ecrã do Diário

**Files:**
- Create: `mobile/app/(tabs)/diario.tsx`, `mobile/src/diario/CartaoDia.tsx`, `mobile/src/diario/FolhaEscrever.tsx`, `mobile/src/diario/useDiario.ts`, `mobile/src/lib/rascunho.ts`
- Test: `mobile/src/diario/CartaoDia.test.tsx`, `mobile/src/diario/useDiario.test.ts`, `mobile/src/lib/rascunho.test.ts`, `mobile/app/(tabs)/diario.test.tsx`

**Interfaces:**
- Consumes: `api.diasDiario`, `api.escreverDiario`, `api.diasJuntos`, `useEspaco`, `genero`, `datas`.
- Produces: `useDiario(espacoId?: string): {dias: DiaDiario[] (com hoje sempre presente no topo, mesmo vazio), carregarMais(), procurar(q), recarregar(), escrever(dia, texto): Promise<void>, diasJuntos: number, aCarregar: boolean, erro: string|null}`; `rascunho.ts`: `guardarRascunho(dia, texto)`, `lerRascunho(dia): Promise<string|null>`, `apagarRascunho(dia)` (AsyncStorage, chave `rascunho:{userId}:{dia}`).
- `CartaoDia` mostra a data (`formatarDia`), a minha metade ("Tu") e a do par (nome). Estados do par: `parTexto` → texto em Caveat; `parEscreveu && !parTexto` → bloco desfocado (`BlurView` sobre linhas fictícias fixas, **nunca** com texto real) + "Já escreveu. Escreve a tua para ver."; `parApagado` → "Apagado"; senão "Ainda não escreveu". Botão "Escrever"/"Editar" só se `podeEscrever(dia, hojeLocal())` e o espaço não está fechado.
- `FolhaEscrever`: título `perguntaDiario(par.nome, par.tratamento)` (sem par: "O que amaste hoje?"), campo multilinha em Caveat, contador `n/2000`, "Guardar". Grava rascunho a cada alteração (debounce 500 ms); apaga-o após gravar com sucesso; ao abrir, se há rascunho, usa-o.
- Ecrã: cabeçalho "Diário a dois" + "{n} dias escritos juntos", pesquisa, lista por mês (`mesAno`), paginação ao chegar ao fim (`antes` = último dia). Sem par: cartão no topo "Convida o teu par" com o código e "Enviar".

- [ ] **Step 1: Testes:**
  - `CartaoDia.test`: com `{parEscreveu:true, parTexto:null}` existe o rótulo "Já escreveu. Escreve a tua para ver." e o bloco desfocado só contém as linhas fictícias fixas (exportadas como `LINHAS_FICTICIAS`); com `parTexto:'gosto do teu riso'` o texto aparece; dia de há 8 dias não mostra "Escrever".
  - `useDiario.test`: lista devolvida sem hoje → `dias[0].dia === hojeLocal()` com `meuTexto:null`.
  - `rascunho_sobrevive_a_erro` (`diario.test.tsx`): `escreverDiario` rejeita `TypeError('Network request failed')` → aparece `"Sem ligação. O teu texto ficou guardado; tenta outra vez."` e `lerRascunho(hoje)` devolve o texto escrito.
  - `DiarioSemPar` (`diario.test.tsx`): `par: null` → mostra "Convida o teu par" e o código; não mostra erro.
- [ ] **Step 2:** `npm test` → FALHA.
- [ ] **Step 3:** Implementar. Acrescentar a `pt.ts` a chave `semLigacaoRascunho` com o texto exato acima (substitui o texto de rede genérico neste ecrã).
- [ ] **Step 4:** `npm test && npm run typecheck` → ok.
- [ ] **Step 5:** Commit `"App: Diário a dois"`.

### Task 12: Momentos

**Files:**
- Create: `mobile/app/(tabs)/momentos/index.tsx`, `mobile/app/(tabs)/momentos/[id].tsx`, `mobile/app/(tabs)/momentos/editar.tsx`, `mobile/src/momentos/fotos.ts`, `mobile/src/componentes/Galeria.tsx`
- Test: `mobile/src/momentos/fotos.test.ts`

**Interfaces:**
- Consumes: `api.momentos`, `api.guardarMomento`, `api.apagarMomento`, `api.enviarFoto`, `api.apagarFotos`, `api.urlsFotos`.
- Produces `fotos.ts`: `prepararFoto(uri: string, largura: number): Promise<string>` (`manipulateAsync` com `resize {width: 1600}` só se `largura > 1600`, `compress: 0.8`, `format: JPEG` — converte HEIC); `enviarTodas(uris: string[], enviar: (uri) => Promise<string>, apagar: (caminhos: string[]) => Promise<void>): Promise<string[]>` — envia em sequência; se uma falhar, apaga as já enviadas e relança o erro.
- Lista: cartões por data desc. (título, data, local, 1.ª foto). Detalhe: galeria + texto; "Editar"/"Apagar" só se `autorId === eu.userId` (apagar com confirmação no próprio ecrã: "Apagar este momento?" / "Apagar" / "Cancelar"). Editor: título*, data*, categoria (sugestões: Restaurante, Passeio, Viagem, Data especial, Casa), local, texto, fotos (`ImagePicker` multi, máx. 10). Ao gravar: `prepararFoto` → `enviarTodas` → `guardarMomento`; se `guardarMomento` falhar, apagar as fotos novas.

- [ ] **Step 1: Testes:** `prepararFoto` chama `manipulateAsync` com `[{resize:{width:1600}}]` para largura 4032 e `[]` para 1200, sempre `{compress:0.8, format:'jpeg'}` (mock de `expo-image-manipulator`). `envio_falhado_limpa`: 3 URIs, a 2.ª falha → `apagar` chamado com `[caminho1]` e a promessa rejeita.
- [ ] **Step 2–4:** FALHA → implementar → `npm test && npm run typecheck` ok.
- [ ] **Step 5:** Commit `"App: Momentos"`.

### Task 13: Nós, definições e espaço anterior

**Files:**
- Create: `mobile/src/componentes/IconeEspaco.tsx`, `mobile/app/(tabs)/nos/nome.tsx`, `mobile/app/(tabs)/nos/index.tsx`, `mobile/app/(tabs)/nos/definicoes.tsx`, `mobile/app/(tabs)/nos/sobre.tsx`, `mobile/app/(tabs)/nos/anterior.tsx`, `mobile/app/(tabs)/nos/aparencia.tsx`
- Test: `mobile/app/(tabs)/nos/index.test.tsx`

**Interfaces:**
- Consumes: `useEspaco`, `api.definirInicioRelacao`, `api.atualizarLembrete`, `api.espacosAnteriores`, `useDiario(espacoId)`.
- `nomeDoEspaco(e: Espaco): string` (em `mobile/src/lib/espaco.ts`) → `e.nome ?? t('nomeApp')`; usado no cabeçalho dos separadores e em Nós. `IconeEspaco({espaco, tamanho})`: foto (URL assinado) se houver e carregar, senão emoji sobre a cor (por defeito ❤ sobre âmbar).
- `nos/nome`: lista `SUGESTOES_NOME` + "Outro…" (campo até 30) + "Usar o nome da app" (põe `nome = null`); escolher emoji (grelha dos 20 emojis de `ICONES` da app atual) e cor (8), ou "Usar uma foto" (`prepararFoto` com largura 512, enviada para `{espaco}/{eu}/icone-{uuid}.jpg`). "Guardar" → `api.atualizarEspaco`.
- `nos/index`: ícone e nome do espaço (toque → `nos/nome`), nomes dos dois (cores eu/par), "Há {n} dias juntos" se houver `inicioRelacao` (senão "Quando começou a vossa história?" → escolher data), código de convite se ainda sem par, ligações para Definições, Espaço anterior (só se `espacosAnteriores().length > 0`), Sobre.
- `definicoes`: nome e tratamento (editar), lembrete (interruptor + hora, por defeito 21:00), "Terminar sessão", "Sair do espaço" e "Apagar a minha conta" (levam à Task 14).
- `nos/aparencia` (Definições → Aparência): Modo (Automático/Claro/Escuro); cartões dos temas prontos e personalizados com mini pré-visualização (cartão do diário + botão) e visto no ativo; "Criar o meu tema" → editor: nome (até 20), base (Quente/Neutra/Fria), destaque, a minha cor, cor do par (12 cores + campo hexadecimal `#RRGGBB` validado), pré-visualização ao vivo em claro e escuro, "Guardar"; nos personalizados "Editar" e "Apagar" (confirmação na própria página). Teste: escolher Sálvia muda `temaId`; hex inválido desativa "Guardar".
- `sobre`: "Feita pela Marina e pelo Roberto", versão da app, ligação à política de privacidade (`Linking.openURL(Constants.expoConfig.extra.privacidadeUrl)`).
- `anterior`: só leitura — diário (`useDiario(espacoId)` sem botões de escrever) e momentos desse espaço.

- [ ] **Step 1:** Testes: com `inicioRelacao = hoje − 390 dias` mostra "Há 390 dias juntos"; com `par: null` mostra o código; `nomeDoEspaco({nome:null})` → `'Entre Nós e Mais Além'`; em `nos/nome`, escolher "Nosso Caminho" e "Guardar" chama `atualizarEspaco({nome:'Nosso Caminho', …})`; "Outro…" com 31 caracteres desativa "Guardar".
- [ ] **Step 2–4:** FALHA → implementar → `npm test && npm run typecheck` ok.
- [ ] **Step 5:** Commit `"App: Nós e definições"`.

### Task 14: Sair do espaço e apagar a conta

**Files:**
- Create: `mobile/app/(tabs)/nos/sair.tsx`, `mobile/src/lib/copia.ts`
- Test: `mobile/src/lib/copia.test.ts`, `mobile/app/(tabs)/nos/sair.test.tsx`

**Interfaces:**
- Produces `copia.ts`: `montarZip(dados: unknown, fotos: {caminho: string, base64: string}[]): Promise<string>` → base64 de um ZIP com `dados.json` e `fotos/<nome>.jpg`; `guardarEPartilhar(base64Zip: string, nomeFicheiro: string): Promise<void>` (escreve em `FileSystem.cacheDirectory` e `Sharing.shareAsync`, `mimeType: 'application/zip'`). Nome: `entre-nos-copia-AAAA-MM-DD.zip`.
- Ecrã `sair` (parâmetro `modo: 'sair'|'apagar'`): explica em 3 linhas o que acontece (o que é teu sai contigo; o teu par fica com o que é dele; não dá para desfazer); botão "Descarregar uma cópia" (exporta, descarrega as próprias fotos por URL assinado, `montarZip`, partilha); confirmação no próprio ecrã — escrever `SAIR` ou `APAGAR` para ativar o botão final "Sair do espaço"/"Apagar a minha conta"; chama `api.sairDoEspaco()`/`api.apagarConta()`; depois `recarregar()`/`terminarSessao()`.

- [ ] **Step 1: Testes:** `montarZip` → abrir com `JSZip.loadAsync` e encontrar `dados.json` igual ao objeto e `fotos/a.jpg`. `sair.test.tsx`: botão final desativado até escrever `SAIR`; depois chama `api.sairDoEspaco` uma vez.
- [ ] **Step 2–4:** FALHA → implementar → `npm test && npm run typecheck` ok.
- [ ] **Step 5:** Commit `"App: sair do espaço e apagar conta"`.

---

## Fase C — Migração do Roberto e da Marina

### Task 15: Programa de migração

**Files:**
- Create: `scripts/migrar-para-supabase.mjs`, `scripts/migracao/converter.mjs`
- Create: `test/migracao/backup-exemplo/db/diario/2026-08-14.json`, `…/2026-08-16.json`, `…/db/momentos/m1.json`, `…/imagens/aaaa….jpg` (**dados fictícios**)
- Test: `test/migracao/converter.test.mjs`
- Modify: `package.json` (raiz) — `"test:migracao": "node --test test/migracao"`; `scripts/README.md` — secção "Migrar para a app nativa".

**Interfaces:**
- Produces `converter.mjs` (puro): `converterDiario(docs: {date, roberto?, marina?}[], ids: {roberto: string, marina: string}, espacoId: string): LinhaDiario[]` → uma linha por metade não vazia, `sempre_visivel: true`, `texto` com `trim`; `converterMomentos(docs: (Doc & {id})[], ids, espacoId): {linha: LinhaMomento, imagens: string[]}[]` → `legado_id = doc.id`, `autor_id = ids[doc.autor] ?? ids.roberto`, `dia = doc.data`, `titulo`, `categoria`, `local`, `texto`, `extra = {pais, companhia, mapa}` (só chaves com valor), `fotos = imagens.map(id => \`${espacoId}/${autor}/${id}.jpg\`)`.
- `migrar-para-supabase.mjs --backup <pasta> --roberto <email> --marina <email> [--aplicar]`: com `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` do ambiente; encontra os dois utilizadores (`auth.admin.listUsers`), exige que estejam no mesmo espaço ativo; sem `--aplicar` só mostra o resumo ("91 dias → 178 metades; 4 momentos; 27 imagens"); com `--aplicar` faz `upsert` do diário em `(espaco_id, autor_id, dia)` e dos momentos em `(espaco_id, legado_id)`, e envia imagens com `upsert: true`. Pode correr várias vezes sem duplicar.

- [ ] **Step 1: Testes** (`node:test`): dia com as duas metades → 2 linhas `sempre_visivel`; dia só com `roberto` → 1 linha; metade `"  "` ignorada; momento com `pais:'PT'` e `mapa:''` → `extra = {pais:'PT'}`; caminho da foto correto; autor desconhecido → Roberto.
- [ ] **Step 2:** `npm run test:migracao` → FALHA.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm run test:migracao` → ok; `node scripts/migrar-para-supabase.mjs --help` mostra a ajuda.
- [ ] **Step 5:** Commit `"Migração: programa para a app nativa"`.

---

## Fase D — Lojas

### Task 16: Modo demonstração, ícone e screenshots

**Files:**
- Create: `mobile/src/api/demo.ts` (implementa `Api` em memória com um casal fictício "Rita" e "Tiago", 20 dias de diário — 2 ainda às cegas —, 5 momentos com fotos de `mobile/assets/demo/`)
- Create: `mobile/assets/icon.png` (1024×1024), `mobile/assets/adaptive-icon.png`, `mobile/assets/splash.png`, `mobile/assets/demo/*.jpg` (fotos livres de direitos ou geradas, sem pessoas reais)
- Create: `store/screenshots.mjs`
- Modify: `package.json` (raiz) — `"store:shots": "node store/screenshots.mjs"`

**Interfaces:**
- `store/screenshots.mjs`: corre `EXPO_PUBLIC_DEMO=1 npx expo export -p web` em `mobile/`, serve `mobile/dist`, e com Playwright tira PNGs em `store/out/` para 6,9" iPhone (1320×2868 → `viewport 440×956, deviceScaleFactor 3`) e Android (1080×1920 → `360×640 @3`), claro, dos ecrãs: Diário (com um dia às cegas), Escrever, Momentos, Detalhe de momento, Nós.
- Ícone: proposta — dois traços de caminho que se juntam num coração, âmbar sobre creme. Mostrar ao Roberto e à Marina antes de fechar.

- [ ] **Step 1:** Teste `demo.test.ts`: `api` demo cumpre a regra às cegas (dia às cegas devolve `parTexto: null`, `parEscreveu: true`).
- [ ] **Step 2–3:** FALHA → implementar.
- [ ] **Step 4:** `npm run store:shots` → 10 PNGs em `store/out/` com as dimensões certas (verificar com `file store/out/*.png`). Ver os PNGs.
- [ ] **Step 5:** Commit `"Lojas: modo demonstração, ícone e screenshots"` (sem `store/out/`, que vai para `.gitignore`).

### Task 17: Configuração de builds, textos das lojas e lançamento

**Files:**
- Modify: `mobile/app.json` — `name: "Between Us"`, `slug: "between-us-and-beyond"`, `scheme: "betweenus"`, `ios.bundleIdentifier` e `android.package` = `com.betweenusandbeyond.app`, `locales: {pt: "./locales/pt.json", en: "./locales/en.json"}` com `CFBundleDisplayName` "Entre Nós"/"Between Us" (Android: `app_name` localizado pelo mesmo mecanismo do SDK em uso ou um config plugin pequeno em `mobile/plugins/nome-localizado.js`), `ios.usesAppleSignIn: true`, `ios.infoPlist.NSPhotoLibraryUsageDescription: "Para juntares fotos aos vossos momentos."`, `ios.config.usesNonExemptEncryption: false`, `android.permissions` mínimas, plugins (`expo-router`, `expo-notifications`, `expo-apple-authentication`, `expo-image-picker` com a mesma frase), `extra.privacidadeUrl`.
- Create: `mobile/eas.json` (perfis `development`, `preview` — APK interno —, `production` com `autoIncrement`)
- Create: `store/privacidade.md` (política em PT-PT: que dados, para quê, onde — UE —, quem vê, como exportar/apagar, contacto), `store/textos-pt.md` (nome, subtítulo ≤30, descrição curta ≤80, descrição longa, palavras-chave ≤100, notas para a revisão da Apple com conta de teste), `store/etiquetas-privacidade.md` (respostas para App Privacy e Data safety: email, nome, conteúdo do utilizador, fotos, identificador de dispositivo para avisos; sem rastreio; sem anúncios)
- Create: `docs/lancamento.md` — lista de verificação com donos

**Conteúdo de `docs/lancamento.md`** (cada linha com caixa e dono):
- Roberto: conta Apple Developer (99 €/ano) e Google Play Console (25 €); confirmar se a conta Google é pessoal nova (teste fechado de 14 dias).
- Roberto (com Claude): criar projeto Supabase em `eu-central-1`; aplicar migrações (`npx supabase db push` ou ferramenta MCP); ativar `pg_cron`/`pg_net`; criar segredos `url_funcoes` e `chave_servico` no vault; publicar as 3 funções; Auth: email OTP de 6 dígitos, Apple (Service ID + chave), Google (IDs de cliente iOS/Android/web), URL de redirecionamento `betweenus://`.
- Roberto: alojar `store/privacidade.md` num URL público e pô-lo em `extra.privacidadeUrl`.
- Claude: `eas build -p android --profile preview` → enviar ao teste fechado do Google Play **o mais cedo possível** (14 dias, 12+ testadores que o Roberto convida).
- Claude: `eas build -p ios --profile production` + `eas submit` → TestFlight para o Roberto e a Marina.
- Roberto e Marina: testar em aparelhos reais a lista "Prova final" (abaixo).
- Roberto e Claude: migração (`--backup` com nova exportação, primeiro sem `--aplicar`, depois com) e confirmação dos dois.
- Claude: submeter para revisão com screenshots, textos, classificação 12+ / Teen, conta de teste para a Apple.
- **Prova final** (manual, em iPhone e Android): criar conta por email, Apple e Google; convidar o par; escrever às cegas e ver a revelação; receber os dois avisos e o lembrete; criar momento com 3 fotos HEIC; editar; o par não consegue editar; sair do espaço com cópia ZIP; apagar conta; app sem rede ao gravar o diário.

- [ ] **Step 1:** Escrever os ficheiros acima.
- [ ] **Step 2:** `cd mobile && npx expo config --type public` → sem erros e com `bundleIdentifier` e plugins certos; `npx expo-doctor` → sem problemas críticos.
- [ ] **Step 3:** Commit `"Lojas: configuração de builds, textos e lista de lançamento"`.
- [ ] **Step 4:** Seguir `docs/lancamento.md` até à aprovação nas duas lojas (passos com o Roberto).
