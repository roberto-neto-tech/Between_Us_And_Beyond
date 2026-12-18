# Nosso Caminho — instruções para o Claude Code

App privada do Roberto e da Marina para guardar as histórias e recordações do casal (diário de
"particularidades", cartas, notas, caminhos/viagens, momentos, álbuns, músicas, mochila,
objetivos e perguntas). Usada sobretudo no telemóvel (iOS e Android).

Escreve sempre em **português de Portugal** (PT-PT), tanto no código visível ao utilizador como
nas respostas. Trata-os pelo nome: Roberto (dono da app) e Marina (convidada, com acesso Editor).

## Duas fases

1. **Agora (em uso):** a app em `src/app.html`, publicada no claude.ai. Tudo o que está abaixo
   descreve esta app.
2. **Próxima fase (planeada):** app nativa Expo + Supabase descrita em
   `docs/especificacao-app-nativa.md` (cópia das instruções do projeto no claude.ai). Ao começar
   essa fase, seguir as "Notas para quando se começar" desse ficheiro e **não partir a app atual**
   — o Roberto e a Marina usam-na todos os dias. Os dados migram-se a partir de `backup/` e de
   uma nova exportação (ver `docs/migracao.md`).

Se um pedido for ambíguo entre as duas, pergunta qual.

## Onde a app vive

- É **uma única página HTML** publicada como Artifact no claude.ai:
  **https://claude.ai/artifact/UCJiEp2GBmCCTPoT7SNkuF**
- O código-fonte é `src/app.html` (sem `<!doctype>`, `<html>`, `<head>` nem `<body>`: o claude.ai
  envolve o ficheiro num esqueleto ao publicar).
- Os dados **não** estão no ficheiro. Estão na base de dados do Artifact (capacidade `db`), as
  imagens no armazenamento de ficheiros do Artifact (capacidade `assets`). Ver
  `docs/modelo-de-dados.md`.
- Publicar só funciona a partir de uma sessão Claude Code **no claude.ai** (web, app desktop ou
  telemóvel), que tem a ferramenta `Artifact`. No terminal local não há essa ferramenta: aí
  edita-se e testa-se, e publica-se depois numa sessão do claude.ai.

## Capacidades declaradas (não mudar sem razão)

```json
{
  "db": { "rules": [
    { "path": "", "read": "interact", "write": "interact" },
    { "path": "data/users/{self}", "read": "interact", "write": "interact" }
  ]},
  "user": {},
  "assets": {}
}
```

Ao republicar, **omite** `capabilities` para manter as atuais. Só as passes (completas) se
mudarem. `data/users/<id>/` é privado de cada conta: lá vivem as notas privadas
(`data/users/<id>/privado/notas`) e o perfil (`data/users/<id>/perfil` → `{eu: "roberto"|"marina"}`).

## Como publicar uma alteração

1. Editar `src/app.html`.
2. `npm run check` (sintaxe do script) e `npm run test` (gera screenshots de telemóvel em
   claro/escuro em `test/out/shots/`). Ver os screenshots das vistas que mudaste.
3. Numa sessão do claude.ai: ler primeiro o artifact (`Artifact` action `read` com o `url`),
   e depois publicar com `Artifact` → `file_path: src/app.html`, `url` acima, um `label` curto
   em português. Sem `icon` (mantém o atual) e sem `capabilities`.
4. Fazer commit com uma mensagem em português.

Comando pronto: `/publicar` (em `.claude/commands/publicar.md`).

## Regras do ambiente do Artifact (importantes)

- CSP: scripts externos só de cdnjs/jsdelivr/unpkg; folhas de estilo só do Google Fonts.
  **Não** carregar imagens, `fetch` ou iframes de outros sites (YouTube, Spotify, etc. ficam
  bloqueados sem erro visível). Por isso as capas de música são carregadas/coladas pelo utilizador.
- Sem `alert/confirm/prompt` (não aparecem): confirmações feitas na própria página.
- Sem `window.print`, sem service workers, sem `<a download>`.
- `localStorage` só para conveniências por aparelho (tema, zoom, "quem sou eu" em cache) e
  sempre dentro de `try/catch`.
- Capacidades via `await window.claude.use("db" | "user" | "assets")` — devolve `null` se não
  disponível; a página tem de funcionar (em modo leitura) sem elas.
- Hash routing só com `#nome` simples (letras, números, hífen).
- Imagens guardadas: `blob(id)` → `"/_blob/" + id`.

## Arquitetura de `src/app.html`

Um ficheiro, três partes:

1. **`<style>`** — tokens de cor em `:root` (claro) + blocos escuros (`prefers-color-scheme` e
   `[data-theme="dark"]`). Tipos: `--f-display` (Bricolage Grotesque), `--f-body` (Onest),
   `--f-hand` (Caveat — letra manuscrita, usada nas particularidades, notas e frases).
   Cores: `--blue` = Roberto, `--rose` = Marina, `--arrow` = destaque âmbar.
2. **Markup** — cabeçalho (marca, botão de tema, botão "eu" → definições), `<main id="view">`,
   FAB, barra de separadores (`Nós · Diário · Cartas · Notas · Momentos · Mais`) e
   `<template id="more-tpl">` com os itens do menu Mais.
3. **`<script>`** (IIFE):
   - Estado global `S` (listas por coleção, `S.loaded`, `S.tab`, `S.trip`, `S.dia`, zoom…).
   - `route()` lê `location.hash` → `S.tab` (+ `S.trip`, `S.sub`, `S.dia`), depois `render()`.
   - `render()` escolhe a vista `vInicio`, `vDiario`, `vCartas`, `vNotas`, `vCaminho`,
     `vMomentos`, `vAlbuns`, `vMochila`, `vObjetivos`, `vPerguntas`, `vDefinicoes`.
     As vistas devolvem HTML em string; todo o texto do utilizador passa por `esc()`.
   - Cliques tratados num único `document.addEventListener("click")` por `data-*`
     (`data-new`, `data-edit`, `data-id`, …).
   - `openEditor(kind, id)` é o editor genérico (folha que sobe de baixo) para quase tudo:
     `diario`, `momentos`, `caminho` (memória/plano), `dia`, `caminhos`, `caminhoTexto`, `custos`,
     `mochila`, `viagem`, `objetivos`, `perguntas`, `cartas`, `notas`, `notasGrupos`, `musicas`.
   - `subscribe(nome, campoOrdem, dir)` liga cada coleção com `onSnapshot` e chama `render()`.
   - Quadros (Cartas e Notas) partilham o motor de arrastar/redimensionar/zoom: `BD()`,
     `onCartaDown/Move/Up`, `setZoom`, `afterCartas`.
   - Fotos: `cropPhoto` (enquadrar 4:3), `uploadFotos`, `openViewer` (visualizador),
     `heroFotos` (moldura do início).
   - Identidade: `me` ("roberto"|"marina"), `setMe()`, `openWelcome()` (primeira vez).

Quando acrescentares uma secção nova: vista `vX()`, entrada em `TABS` (e em `MAIS` + template se
for para o menu Mais), ramo em `render()`, `subscribe()` da coleção, chave em `S.loaded`, ramo
no `openEditor` (corpo + gravação) e, se puder ser apagado, em `canDelete`.

## Testes locais (sem claude.ai)

- `test/mock-claude.js` simula `window.claude.use("db" | "user" | "assets")` em memória.
- `test/fixtures.json` tem **dados fictícios** (nunca pôr aqui dados reais).
- `npm run build:test` → `test/out/index.html` (abre no navegador; `#diario`, `#notas`, …).
- `npm run shots` → screenshots iPhone em claro e escuro de cada separador.
- `npm test` faz tudo.

## Dados reais

- Ler/escrever dados reais só com a ferramenta `ArtifactData` (numa sessão do claude.ai), com
  `url` do artifact. Em escritas a documentos existentes passar sempre `if_version`.
- `backup/` tem uma cópia de segurança (JSON de cada coleção + imagens) tirada a 21/11/2026.
  É privada: não publicar nem copiar para fixtures.
- Importar particularidades novas do Excel: ver `scripts/README.md`
  (`scripts/importar_particularidades.py`). Colunas: A = data, B = Roberto, C = Marina.
  Nunca sobrescrever um dia que foi editado na app (comparar `version`/conteúdo primeiro).

## Estilo e tom

- Mobile-first, gutter de 16px com `env(safe-area-inset-*)`, nada de scroll horizontal.
- Copy curto, direto e carinhoso; botões dizem o que fazem ("Guardar", "Revelar como surpresa").
- Erros explicam o que fazer, sem pedir desculpa.
- Manter a letra manuscrita onde é pessoal (particularidades, notas, frases do dia).

## App nativa (`mobile/` + `supabase/`)

A app nativa (Expo + Expo Router + TypeScript, backend Supabase) vive em `mobile/` e `supabase/`.
**A app atual continua a ser `src/app.html`**: o Roberto e a Marina usam-na todos os dias, por isso
nada do trabalho na app nativa pode partir `src/app.html`, `test/` nem a publicação no claude.ai.

- `npm run db:test` — testes da base de dados Supabase (`supabase/tests`).
- `npm run fn:test` — testes das funções Edge (`supabase/functions`).
- `cd mobile && npm test` — testes Jest da app (`jest-expo`); `npm run typecheck` para o TypeScript.
- `cd mobile && npx expo start` — arrancar a app em desenvolvimento.
- `cd mobile && npm run visual` — verificação visual (ícones centrados, texto cortado, sobreposições, toque ≥ 44, margens 16, contraste 4,5) das rotas em `scripts/rotas-visuais.json`; screenshots em `mobile/test-out/visual/`. Usa `playwright-core` com o Chromium de `PW_CHROMIUM`, senão `/opt/pw-browsers/chromium`, senão o do Playwright. Ecrãs só com os componentes de `mobile/src/ui/` (catálogo em `/dev/catalogo`). `npm run visual -- --defeito` tem de falhar em todas as regras; `npm run visual:teste` testa o próprio verificador.
- Lojas (`store/`, saída em `store/out/`, fora do git): `npm run store:shots` tira os 10 screenshots à app em modo demonstração (`EXPO_PUBLIC_DEMO=1`, casal fictício de `mobile/src/api/demo.ts`); `npm run store:icones` gera os ícones de `mobile/assets/` a partir de `store/icone/icone.svg` e a folha `store/out/icone-proposta.png`; `npm run store:fotos` gera as fotos de `mobile/assets/demo/`.
- Rotas em `mobile/app/`, código em `mobile/src/` (`tema.ts`, `textos/`, `lib/`). Texto visível ao
  utilizador sempre via `t()` (`mobile/src/textos`), em português de Portugal.
- Identificador `com.betweenusandbeyond.app`, esquema `betweenus`.
