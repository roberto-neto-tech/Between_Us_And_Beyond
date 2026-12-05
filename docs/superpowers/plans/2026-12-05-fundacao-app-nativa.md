# Fundação da app nativa — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uma app Expo que corre em iOS, Android e Web, onde duas pessoas criam conta (Apple, Google ou email), ligam-se como casal com um código de 6 caracteres, veem os separadores vazios da v1 e podem apagar a conta — tudo protegido por RLS no Supabase.

**Architecture:** Projeto Expo isolado em `mobile/` (a app atual em `src/app.html` e os seus testes ficam intactos — o Roberto e a Marina usam-na todos os dias). Base de dados em migrações SQL do Supabase CLI em `mobile/supabase/`, com a lógica de emparelhamento em funções RPC `security definer` e testes pgTAP. O cliente fala com o Supabase só através de `src/lib/*`; o estado de sessão e de casal vive em dois providers React.

**Tech Stack:** Expo (SDK estável mais recente, mínimo 52) + TypeScript + Expo Router, NativeWind, `@supabase/supabase-js`, Supabase CLI + pgTAP, Jest (`jest-expo`) + `@testing-library/react-native`, `expo-apple-authentication`, `@react-native-google-signin/google-signin`, `expo-localization`, `@expo-google-fonts/*`.

**Spec:** `docs/especificacao-app-nativa.md` (secções 2, 3, 5, 6), `docs/v1-ambito.md`, `docs/analise-excel.md`.

## Roteiro da v1 (um plano por linha; este documento é o plano 1)

1. **Fundação** (este plano): projeto, esquema base, contas, emparelhamento, apagar conta, separadores vazios.
2. **Diário de particularidades**: entrada diária de cada um, revelação quando os dois escrevem, contador de dias seguidos.
3. **Pergunta do dia**: 40 de Proust → 40 do questionário romântico → banco próprio; respostas às cegas; tema "Intimidade" desligado por defeito.
4. **Momentos e lugares**: fotos comprimidas, linha do tempo, tipo "Lugar/Restaurante" com mapa, companhia e motivo.
5. **Cartas e notas-surpresa**: quadro de cartas, notas que se revelam numa data ou como surpresa.
6. **Viagens**: etapas, paragens por km, palavra e frase do dia, mochila, custos automáticos, carimbos, reservas escondidas até tocar.
7. **Migração** dos dados do Roberto e da Marina a partir de `backup/` e de nova exportação.
8. **Lojas**: política de privacidade, conta de demonstração para revisão, ícone, capturas, EAS Build/Submit, classificação etária.

## Global Constraints

- Todo o texto visível em **português de Portugal**, sempre através de `t("chave")` (`src/i18n/pt.ts`); inglês fica para depois mas a estrutura existe desde já.
- Código em `mobile/src/app` (ecrãs), `mobile/src/components`, `mobile/src/lib/supabase.ts`, `mobile/src/hooks`, `mobile/src/types/database.ts` (spec §6).
- RLS ligado em **todas** as tabelas; só os dois membros de um casal acedem aos dados desse casal (spec §2).
- Um casal tem exatamente duas contas (`partner_a_id`, `partner_b_id`); cada conta pertence a no máximo um casal (spec §3).
- Código de convite: 6 caracteres do alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (sem O, 0, I, 1).
- Cores: fundo `#FAF8F5`, destaque `#D96B52`, texto `#1E1E1E`; parceiro A azul `#3B6EA8`, parceiro B rosa `#C25B7A`. Letras: Bricolage Grotesque (títulos), Onest (corpo), Caveat (manuscrita).
- Web: contentor centrado com `max-width: 720px`.
- Variáveis: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` em `mobile/.env` (no `.gitignore`). Nunca a chave `service_role` no cliente.
- Estados de carregamento, vazio (copy carinhoso) e erro de rede em todos os ecrãs; erros dizem o que fazer, sem pedir desculpa.
- Não tocar em `src/app.html`, `test/`, `CLAUDE.md` (exceto a secção "Duas fases" na Task 8) nem nos comandos `/publicar`.

## Review Focus

- **Código escrito de forma desleixada** (minúsculas, espaços, hífen: `ab3 k9p`, `AB3-K9P`) → deve ser aceite. Teste em Task 3 (`normalizeInviteCode`).
- **Usar o próprio código** → mensagem "Este é o teu código. Envia-o à tua pessoa." e nada muda. Teste pgTAP em Task 2.
- **Terceira pessoa a usar um código já usado** → "Este código já foi usado ou não existe. Pede um novo." (`not_found`, porque o código é apagado ao emparelhar) e o casal fica igual. Teste pgTAP em Task 2.
- **Quem já está num casal tenta criar ou entrar noutro** → recusado com `already_paired`. Teste pgTAP em Task 2.
- **Apagar a conta com o parceiro ainda ligado** → o parceiro continua com o espaço, fica em estado "à espera" com um código novo; quem apagou desaparece. Teste pgTAP em Task 2 e teste de ecrã em Task 7.

---

### Task 1: Projeto Expo em `mobile/` com tema, letras e i18n

**Files:**
- Create: `mobile/` (via `npx create-expo-app@latest mobile --template default`), depois limpar os exemplos
- Create: `mobile/src/theme.ts`, `mobile/src/i18n/pt.ts`, `mobile/src/i18n/index.ts`, `mobile/tailwind.config.js`, `mobile/global.css`, `mobile/.env.example`
- Modify: `.gitignore` (acrescentar `mobile/.env`, `mobile/.expo/`, `mobile/node_modules/`)
- Test: `mobile/src/i18n/__tests__/i18n.test.ts`

**Interfaces:**
- Produces: `t(key: keyof typeof pt, vars?: Record<string, string | number>): string`; `colors` e `fonts` exportados de `src/theme.ts`; scripts `npm test`, `npm run typecheck` (`tsc --noEmit`), `npm run lint` em `mobile/package.json`.

- [ ] **Step 1:** Criar o projeto, mover as rotas para `src/app` (Expo Router suporta `src/app`), apagar ecrãs e componentes de exemplo, instalar NativeWind segundo a documentação oficial da versão do SDK, `expo-localization`, `@expo-google-fonts/bricolage-grotesque`, `@expo-google-fonts/onest`, `@expo-google-fonts/caveat`, `jest-expo`, `@testing-library/react-native`.
- [ ] **Step 2: Teste que falha**

```ts
import { t } from "../index";
test("devolve o texto em PT-PT", () => { expect(t("app.nome")).toBe("Nosso Caminho"); });
test("substitui variáveis", () => { expect(t("casal.esperar", { codigo: "AB3K9P" })).toContain("AB3K9P"); });
test("chave desconhecida devolve a própria chave", () => { expect(t("nao.existe" as any)).toBe("nao.existe"); });
```

- [ ] **Step 3:** `cd mobile && npm test -- i18n` → FALHA (módulo não existe).
- [ ] **Step 4:** Implementar `src/i18n/pt.ts` (objeto plano de chaves → texto; começa com `app.nome`, e as chaves de cada task seguinte acrescentam-se lá) e `t()` com substituição `{nome}`. `src/theme.ts` com as cores e letras das Global Constraints; carregar as letras no `_layout.tsx` raiz com `useFonts` e manter o splash até carregarem.
- [ ] **Step 5:** `npm test && npm run typecheck && npx expo export --platform web` → tudo passa.
- [ ] **Step 6:** Commit `"App nativa: projeto Expo com tema, letras e textos em PT-PT"`.

### Task 2: Esquema base no Supabase (perfis, casais, emparelhamento) com testes pgTAP

**Files:**
- Create: `mobile/supabase/config.toml` (`npx supabase init` dentro de `mobile/`)
- Create: `mobile/supabase/migrations/20261205000001_fundacao.sql`
- Create: `mobile/supabase/tests/fundacao.test.sql`

**Interfaces:**
- Produces (SQL, schema `public`):
  - `profiles(id uuid pk references auth.users on delete cascade, display_name text not null default '', partner_nickname text, created_at timestamptz default now())` — criado por trigger `on auth.users insert`.
  - `couples(id uuid pk default gen_random_uuid(), invite_code text unique, partner_a_id uuid references auth.users on delete set null, partner_b_id uuid references auth.users on delete set null, started_on date, created_at timestamptz default now(), check (partner_a_id is distinct from partner_b_id))` + índices únicos parciais em `partner_a_id` e `partner_b_id`.
  - `my_couple_id() returns uuid` — `stable security definer`, `set search_path = ''`.
  - `create_couple() returns table(couple_id uuid, invite_code text)`.
  - `join_couple(p_code text) returns uuid`.
  - Erros: `raise exception using errcode = 'P0001', message = '<chave>'` com chave ∈ `not_found`, `couple_full`, `own_code`, `already_paired`, `not_authenticated`.
  - Trigger em `couples` após `update`: se os dois parceiros ficam `null` → apaga a linha; se um parceiro fica `null` e o casal não tem código → gera código novo (estado "à espera").
- RLS: `profiles` — ler o próprio e o do parceiro (via `my_couple_id()`), escrever só o próprio. `couples` — ler só `id = my_couple_id()`; sem `insert/update/delete` diretos (só pelas RPC).

- [ ] **Step 1: Testes pgTAP que falham** em `fundacao.test.sql` (usar `tests.create_supabase_user`/`authenticate_as` do pacote `basejump-supabase_test_helpers`, ou equivalente com `set local role authenticated` + `request.jwt.claims`). Asserções:
  - `create_couple()` devolve código que corresponde a `^[A-HJ-NP-Z2-9]{6}$`.
  - Segunda chamada de `create_couple()` pelo mesmo utilizador → `throws_ok(..., 'P0001', 'already_paired')`.
  - `join_couple(lower(codigo))` pela Marina → devolve o mesmo `couple_id`; depois `invite_code` é `null` e `partner_b_id` é a Marina.
  - `join_couple` com o próprio código → `own_code`; com código usado por terceira pessoa → `not_found` (o código foi apagado ao emparelhar; a mensagem na app diz "já foi usado ou não existe"); código inexistente → `not_found`.
  - Utilizador fora do casal: `select count(*) from couples` = 0 e `select count(*) from profiles` = 1 (só o próprio).
  - `delete from auth.users where id = <Roberto>` → casal continua, `partner_a_id` null, `invite_code` novo não nulo; apagar também a Marina → `couples` vazio.
- [ ] **Step 2:** `cd mobile && npx supabase start && npx supabase test db` → FALHA (funções não existem). Se não houver Docker: correr num projeto Supabase de desenvolvimento com `npx supabase test db --db-url "$DEV_DB_URL"`.
- [ ] **Step 3:** Escrever a migração. Em `join_couple`: normalizar `upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g'))`, selecionar o casal com `for update` (evita duas pessoas entrarem ao mesmo tempo), validar pela ordem `not_authenticated → already_paired → not_found → own_code → couple_full`, preencher o lugar vazio e pôr `invite_code = null`, `started_on = coalesce(started_on, current_date)`. Em `create_couple`: gerar código aleatório do alfabeto, repetir em caso de colisão. Revogar `execute` a `anon` nas três funções.
- [ ] **Step 4:** `npx supabase test db` → PASSA. `npx supabase db lint` sem erros.
- [ ] **Step 5:** Commit `"App nativa: esquema base com perfis, casais e emparelhamento"`.

### Task 3: Cliente Supabase, tipos e funções de casal

**Files:**
- Create: `mobile/src/lib/supabase.ts`, `mobile/src/types/database.ts` (gerado: `npx supabase gen types typescript --local`), `mobile/src/lib/inviteCode.ts`, `mobile/src/lib/couple.ts`
- Test: `mobile/src/lib/__tests__/inviteCode.test.ts`, `mobile/src/lib/__tests__/couple.test.ts`

**Interfaces:**
- Consumes: RPC e erros da Task 2.
- Produces:
  - `supabase: SupabaseClient<Database>` — sessão em `@react-native-async-storage/async-storage` (no web, `localStorage`), `autoRefreshToken: true`, `detectSessionInUrl: false`; `AppState` liga/desliga `startAutoRefresh`.
  - `normalizeInviteCode(raw: string): string | null`.
  - `type CoupleErrorCode = "invalid_code" | "not_found" | "couple_full" | "own_code" | "already_paired" | "network"`; `class CoupleError extends Error { code: CoupleErrorCode }`.
  - `createCouple(): Promise<{ coupleId: string; inviteCode: string }>`; `joinCouple(raw: string): Promise<{ coupleId: string }>` (normaliza antes; `invalid_code` sem chamar o servidor).

- [ ] **Step 1: Testes que falham**

```ts
expect(normalizeInviteCode(" ab3 k9p ")).toBe("AB3K9P");
expect(normalizeInviteCode("AB3-K9P")).toBe("AB3K9P");
expect(normalizeInviteCode("AB3K9")).toBeNull();      // curto
expect(normalizeInviteCode("AB0K9P")).toBeNull();     // 0 não existe no alfabeto
// couple.test.ts com supabase.rpc simulado (jest.mock("../supabase"))
await expect(joinCouple("x")).rejects.toMatchObject({ code: "invalid_code" });           // rpc não chamado
rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "own_code" } });
await expect(joinCouple("AB3K9P")).rejects.toMatchObject({ code: "own_code" });
rpc.mockRejectedValue(new TypeError("Network request failed"));
await expect(createCouple()).rejects.toMatchObject({ code: "network" });
```

- [ ] **Step 2:** `npm test -- lib` → FALHA.
- [ ] **Step 3:** Implementar. Erro `P0001` com chave conhecida → `CoupleError(<chave>)`; falha de rede (`TypeError` do `fetch`) → `CoupleError("network")`; qualquer outro erro → relançar o original (não o esconder atrás de uma mensagem errada).
- [ ] **Step 4:** `npm test -- lib && npm run typecheck` → PASSA.
- [ ] **Step 5:** Commit `"App nativa: cliente Supabase e funções de emparelhamento"`.

### Task 4: Sessão e casal (providers) e encaminhamento

**Files:**
- Create: `mobile/src/hooks/useSession.tsx`, `mobile/src/hooks/useCouple.tsx`
- Modify: `mobile/src/app/_layout.tsx`
- Create: `mobile/src/app/(auth)/_layout.tsx`, `mobile/src/app/(pairing)/_layout.tsx`, `mobile/src/app/(app)/_layout.tsx`
- Test: `mobile/src/hooks/__tests__/useCouple.test.tsx`

**Interfaces:**
- Consumes: `supabase`, `Database`.
- Produces:
  - `SessionProvider`, `useSession(): { session: Session | null; loading: boolean }`.
  - `CoupleProvider`, `useCouple(): { status: "loading" | "unpaired" | "waiting" | "paired" | "error"; couple: Couple | null; me: Profile | null; partner: Profile | null; refresh(): Promise<void> }` — `waiting` = casal com `invite_code` e um lugar vazio. Subscreve Realtime em `couples` (filtro `id=eq.<id>`) para passar de `waiting` a `paired` sozinho quando o parceiro entra.
  - Encaminhamento no `_layout.tsx` raiz com `Stack.Protected`/redirects: sem sessão → `(auth)`; `unpaired|waiting` → `(pairing)`; `paired` → `(app)`.

- [ ] **Step 1: Teste que falha** — com `supabase` simulado: sem linha em `couples` → `status === "unpaired"`; linha com `invite_code` e `partner_b_id` null → `"waiting"`; linha completa → `"paired"` e `partner` é o perfil do outro; erro de rede → `"error"`.
- [ ] **Step 2:** `npm test -- useCouple` → FALHA.
- [ ] **Step 3:** Implementar. Ativar Realtime para `couples` na migração (`alter publication supabase_realtime add table couples`) — acrescentar numa migração nova `20261205000002_realtime_couples.sql`.
- [ ] **Step 4:** `npm test && npm run typecheck` → PASSA.
- [ ] **Step 5:** Commit `"App nativa: sessão, casal e encaminhamento"`.

### Task 5: Entrar com Apple, Google e email

**Files:**
- Create: `mobile/src/lib/auth.ts`, `mobile/src/app/(auth)/entrar.tsx`, `mobile/src/components/AuthButton.tsx`
- Modify: `mobile/app.json` (`ios.usesAppleSignIn: true`, plugin `@react-native-google-signin/google-signin`, `ios.bundleIdentifier` e `android.package` = `pt.nossocaminho.app`), `mobile/src/i18n/pt.ts`
- Test: `mobile/src/app/(auth)/__tests__/entrar.test.tsx`

**Interfaces:**
- Consumes: `supabase`.
- Produces: `signInWithApple(): Promise<void>` (nonce SHA-256 com `expo-crypto`, `supabase.auth.signInWithIdToken({ provider: "apple", token, nonce })`, guarda o nome completo em `profiles.display_name` só na primeira vez, porque a Apple só o envia uma vez); `signInWithGoogle(): Promise<void>` (`signInWithIdToken({ provider: "google" })`); `signInWithEmail(email: string, password: string): Promise<void>`; `signUpWithEmail(email, password, name): Promise<void>`. Cancelamento pelo utilizador → não mostra erro.
- Ecrã: botão Apple só em iOS (e web), Google em todas, email por baixo ("Entrar com email"). Email+palavra-passe existe também para a conta de demonstração da revisão das lojas.

- [ ] **Step 1: Teste que falha** — em Android simulado não aparece o botão Apple; em iOS aparece; cancelar o Google (`statusCodes.SIGN_IN_CANCELLED`) não mostra mensagem; palavra-passe errada mostra `t("auth.erro.credenciais")` = "Email ou palavra-passe errados. Tenta outra vez.".
- [ ] **Step 2:** `npm test -- entrar` → FALHA.
- [ ] **Step 3:** Implementar ecrã e `auth.ts`. Configurar os fornecedores Apple e Google no `config.toml` (local) com IDs de cliente vindos de variáveis de ambiente.
- [ ] **Step 4:** `npm test && npm run typecheck` → PASSA. Verificação manual num simulador iOS ou dispositivo (a Apple não funciona no Expo Go: usar `npx expo run:ios` ou build de desenvolvimento EAS) e registar o resultado no commit.
- [ ] **Step 5:** Commit `"App nativa: entrar com Apple, Google e email"`.

### Task 6: Ecrãs de emparelhamento

**Files:**
- Create: `mobile/src/app/(pairing)/index.tsx` (escolher), `mobile/src/app/(pairing)/codigo.tsx` (mostrar código e esperar), `mobile/src/app/(pairing)/entrar-codigo.tsx`, `mobile/src/components/InviteCodeInput.tsx`
- Modify: `mobile/src/i18n/pt.ts`
- Test: `mobile/src/app/(pairing)/__tests__/pairing.test.tsx`

**Interfaces:**
- Consumes: `createCouple`, `joinCouple`, `CoupleError`, `useCouple`.
- Produces: fluxo completo; `codigo.tsx` mostra o código em letras grandes, botão "Partilhar código" (`Share.share`) e passa sozinho para a app quando `useCouple().status` muda para `paired`.
- Textos (`pt.ts`): `casal.criar` = "Criar o nosso espaço", `casal.entrar` = "Tenho um código", `casal.esperar` = "Envia este código à tua pessoa: {codigo}", e um por erro — `invalid_code` "O código tem 6 letras e números.", `not_found` "Este código já foi usado ou não existe. Pede um novo.", `own_code` "Este é o teu código. Envia-o à tua pessoa.", `couple_full` "Este espaço já tem duas pessoas.", `already_paired` "Já estás ligado a um espaço.", `network` "Sem ligação. Verifica a internet e tenta outra vez."

- [ ] **Step 1: Teste que falha** — escrever `ab3 k9p` e carregar "Entrar" chama `joinCouple("ab3 k9p")`; com `CoupleError("own_code")` aparece o texto `own_code`; o botão fica desativado durante o pedido (sem pedidos duplicados); em `codigo.tsx`, quando o estado muda para `paired`, navega para `/(app)`.
- [ ] **Step 2:** `npm test -- pairing` → FALHA.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test && npm run typecheck` → PASSA.
- [ ] **Step 5:** Commit `"App nativa: criar espaço e entrar com código"`.

### Task 7: Separadores da v1, definições e apagar conta

**Files:**
- Create: `mobile/src/app/(app)/(tabs)/_layout.tsx`, `hoje.tsx`, `momentos.tsx`, `viagens.tsx`, `cartas.tsx`; `mobile/src/app/(app)/definicoes.tsx`; `mobile/src/components/EmptyState.tsx`
- Create: `mobile/supabase/functions/delete-account/index.ts`
- Modify: `mobile/src/i18n/pt.ts`
- Test: `mobile/src/app/(app)/__tests__/definicoes.test.tsx`

**Interfaces:**
- Consumes: `useCouple`, `useSession`, `supabase`.
- Produces:
  - Separadores: **Hoje** (diário + pergunta do dia, planos 2–3), **Momentos**, **Viagens**, **Cartas**. Barra em baixo no telemóvel, barra lateral à esquerda no web largo (≥ 900px). Cada um com `EmptyState({ title, body })` e copy carinhoso.
  - `definicoes.tsx`: nome, apelido do parceiro (`profiles.partner_nickname`, "Como queres chamar à tua pessoa?"), terminar sessão, **Apagar conta**.
  - Edge Function `delete-account`: `POST` com o JWT do utilizador; valida com `supabase.auth.getUser(jwt)`; apaga com `auth.admin.deleteUser(id)` (cliente com `SUPABASE_SERVICE_ROLE_KEY` só no servidor); devolve `204`. A cascata da Task 2 trata do resto.
  - Confirmação na própria página (sem `Alert` nativo para funcionar igual no web): escrever `APAGAR` para ativar o botão; texto explica que o espaço continua para a outra pessoa.

- [ ] **Step 1: Teste que falha** — botão "Apagar conta" desativado até escrever `APAGAR` (aceitar minúsculas); ao confirmar chama `supabase.functions.invoke("delete-account")` e depois `supabase.auth.signOut()`; se a função falhar mostra "Não foi possível apagar a conta. Verifica a internet e tenta outra vez." e **não** termina a sessão.
- [ ] **Step 2:** `npm test -- definicoes` → FALHA.
- [ ] **Step 3:** Implementar separadores, definições e função. `npx supabase functions serve delete-account` e testar com `curl` um utilizador local: resposta `204` e utilizador desaparece de `auth.users`.
- [ ] **Step 4:** `npm test && npm run typecheck && npx supabase test db` → PASSA.
- [ ] **Step 5:** Commit `"App nativa: separadores, definições e apagar conta"`.

### Task 8: Projeto Supabase real, verificação de ponta a ponta e documentação

**Files:**
- Create: `mobile/README.md`
- Modify: `CLAUDE.md` (secção "Duas fases": a fase 2 começou em `mobile/`), `docs/v1-ambito.md` (marcar o plano 1 como feito)

- [ ] **Step 1:** **Pedir confirmação ao Roberto** antes de criar o projeto Supabase (pode ter custos). Criar o projeto (região `eu-west`, nome "nosso-caminho"), aplicar as migrações (`npx supabase db push`), publicar a função `delete-account`, configurar Apple e Google no painel de Auth.
- [ ] **Step 2:** `npx supabase gen types typescript --project-id <id> > src/types/database.ts` e confirmar que `npm run typecheck` passa sem diferenças inesperadas. Correr os conselhos de segurança (`get_advisors` tipo `security`) → zero avisos de RLS.
- [ ] **Step 3:** Verificação de ponta a ponta no web (`npx expo start --web`) com Playwright e duas contas de email de teste: A cria espaço → B entra com o código em minúsculas → A passa sozinho para os separadores → B apaga a conta → A volta a "à espera" com código novo. Capturas de telemóvel em `mobile/test-out/` (no `.gitignore`).
- [ ] **Step 4:** `mobile/README.md`: como correr, variáveis, migrações, testes. Atualizar `CLAUDE.md` e `docs/v1-ambito.md`.
- [ ] **Step 5:** Commit `"App nativa: projeto Supabase ligado e fundação verificada"` e push.
