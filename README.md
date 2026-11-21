# Nosso Caminho

A app do Roberto e da Marina para guardar as nossas histórias e recordações: diário de
particularidades, cartas, notas (com surpresas), caminhos, momentos, álbuns, músicas, mochila,
objetivos e perguntas.

**App:** https://claude.ai/artifact/UCJiEp2GBmCCTPoT7SNkuF (privada — só para quem foi convidado)

## Continuar o desenvolvimento no Claude Code

**Recomendado — sessão no claude.ai (web, app desktop ou telemóvel):**
abrir o Claude Code no claude.ai com este repositório. Aí o Claude consegue editar, testar
**e publicar** a app (`/publicar`), ler/escrever os dados reais e fazer cópias de segurança
(`/backup`).

**No computador (terminal):**

```bash
git clone https://github.com/Roberto-Neto-Winsig/Between_Us_And_Beyond.git
cd Between_Us_And_Beyond
npm install
npx playwright install chromium
npm test        # verifica, gera test/out/index.html e screenshots
claude          # abre o Claude Code
```

No terminal dá para desenvolver e testar com dados fictícios; para **publicar**, abre a mesma
sessão/repositório no claude.ai e corre `/publicar`.

## Estrutura

| Pasta | O quê |
|---|---|
| `src/app.html` | A app inteira (HTML + CSS + JS num só ficheiro) |
| `CLAUDE.md` | Instruções e arquitetura para o Claude Code |
| `docs/` | Modelo de dados, histórico de decisões, notas para migração futura |
| `test/` | Simulação local da base de dados, dados fictícios, verificação e screenshots |
| `scripts/` | Importar particularidades do Excel |
| `backup/` | Cópia de segurança dos dados reais (privado) |
| `.claude/commands/` | `/publicar`, `/backup`, `/importar-particularidades` |

## Comandos

| Comando | Faz |
|---|---|
| `npm run check` | Verifica a sintaxe e regras básicas do `src/app.html` |
| `npm run build:test` | Gera `test/out/index.html` com dados fictícios (abre no navegador) |
| `npm run shots` | Screenshots de telemóvel, claro e escuro, de cada separador |
| `npm test` | Os três acima |
