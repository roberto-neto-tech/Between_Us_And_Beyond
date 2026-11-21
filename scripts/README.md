# Scripts

## `importar_particularidades.py`

Importa particularidades novas do Excel para o Diário sem estragar o que foi escrito na app.

1. Numa sessão do Claude Code no claude.ai, exportar a coleção atual:
   ArtifactData → `list`, `collection: "diario"`, `query: {"limit": 1000}`,
   `out_dir: "importacao/export"`.
2. Correr:
   ```bash
   pip install openpyxl msoffcrypto-tool
   XLSX_PASSWORD='…' python3 scripts/importar_particularidades.py Caminho_Santiago_Plan_2026.xlsx importacao/export importacao
   ```
3. Rever `importacao/conflitos.txt` (dias em que a app e o Excel têm textos diferentes — não são
   tocados).
4. Enviar `importacao/lote_N.json` com ArtifactData → `batch` (`writes` = conteúdo do lote).

Ou simplesmente pedir ao Claude: `/importar-particularidades` com o Excel anexado.

`importacao/` e os `.xlsx` estão no `.gitignore`.
