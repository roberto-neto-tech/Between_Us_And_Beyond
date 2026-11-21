---
description: Importar particularidades novas do Excel para o Diário da app
---

O utilizador anexou (ou indicou) o Excel atualizado. Segue `scripts/README.md`:

1. Pede a palavra-passe do Excel se não a tiveres (não a escrevas em ficheiros nem em commits).
2. Exporta a coleção `diario` atual com ArtifactData (`list`, limit 1000, `out_dir`
   `importacao/export`) e guarda as versões devolvidas em `importacao/export/versoes.json`.
3. Corre `scripts/importar_particularidades.py` com `XLSX_PASSWORD` no ambiente.
4. Mostra o resumo (novos, completados, conflitos). Se houver conflitos, pergunta o que fazer
   antes de os tocar.
5. Envia cada `importacao/lote_N.json` com ArtifactData `batch`.
6. Confirma quantos dias o Diário tem agora.
