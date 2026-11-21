---
description: Atualizar a cópia de segurança dos dados da app em backup/
---

Atualiza `backup/` com os dados atuais da app (url
`https://claude.ai/artifact/UCJiEp2GBmCCTPoT7SNkuF`):

1. Para cada coleção de `docs/modelo-de-dados.md` (diario, caminhos, caminho, momentos, fotos,
   musicas, cartas, notas, notasGrupos, mochila, objetivos, perguntas, config): ArtifactData
   `list`, `query: {"limit": 1000}`, `out_dir: backup/db`.
2. Junta todos os ids de imagens referidos (`fotos[]`, `asset`, `original`, `capa`, `imagem`) e
   descarrega os que ainda não existem em `backup/imagens/` com `Artifact` action `read`,
   `path: <id>`, `out_dir: backup/imagens` (uma imagem por chamada).
3. Atualiza a data em `backup/LEIA-ME.md`, faz commit "Cópia de segurança AAAA-MM-DD" e push.
