---
description: Testar e publicar src/app.html na app Nosso Caminho (claude.ai)
---

Publica a versão atual de `src/app.html` no artifact da app.

1. Corre `npm run check`. Se falhar, corrige antes de continuar.
2. Corre `npm test` e olha para os screenshots em `test/out/shots/` das vistas que mudaram
   (claro e escuro). Corrige o que estiver partido (texto cortado, sobreposições, scroll lateral).
3. Lê o artifact com a ferramenta `Artifact` (action `read`, url
   `https://claude.ai/artifact/UCJiEp2GBmCCTPoT7SNkuF`) para confirmar que a versão publicada é a
   que esperas (se alguém publicou entretanto, junta as alterações primeiro).
4. Publica com `Artifact`: `file_path: src/app.html`, `url` acima, `label` curto em PT-PT com o que
   mudou ($ARGUMENTS se foi dado). Não passes `icon` nem `capabilities`.
   Se não tiveres a ferramenta `Artifact` (terminal local), para aqui e diz que é preciso publicar
   a partir de uma sessão do Claude Code no claude.ai.
5. Faz commit (mensagem em português) e push.
6. Diz numa frase o que mudou na app.
