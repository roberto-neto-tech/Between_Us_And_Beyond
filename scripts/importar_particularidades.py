#!/usr/bin/env python3
"""Prepara a importação das particularidades do Excel para a app.

Compara o separador "Paricularidades" do Excel com uma exportação atual da coleção `diario`
e gera lotes de escritas (até 50 por lote) para a ferramenta ArtifactData (action "batch").

Uso:
  XLSX_PASSWORD=... python3 scripts/importar_particularidades.py <ficheiro.xlsx> <pasta-export-diario> [pasta-saida]

  <pasta-export-diario> = pasta com <AAAA-MM-DD>.json de cada dia, obtida numa sessão do claude.ai com
  ArtifactData action "list", collection "diario", query {"limit": 1000}, out_dir=<pasta>.
  (Cada ficheiro é o documento; a versão vem no resultado da listagem — guarde-as em versoes.json
  no formato {"AAAA-MM-DD": versão} na mesma pasta, se quiser escritas fixadas com if_version.)

Regras:
  - Dia novo no Excel  -> cria.
  - Dia igual          -> ignora.
  - Dia diferente      -> só atualiza o lado que está VAZIO na app; se a app já tem texto
                          diferente nesse lado, NÃO mexe e lista em conflitos.txt para decidir à mão.
  - Dia só na app      -> nunca é apagado.
Colunas do Excel: A = data, B = Roberto, C = Marina.
"""
import datetime, io, json, os, sys

try:
    import openpyxl
except ImportError:
    sys.exit("Falta o openpyxl: pip install openpyxl msoffcrypto-tool")


def abrir(xlsx):
    pw = os.environ.get("XLSX_PASSWORD")
    with open(xlsx, "rb") as f:
        raw = f.read()
    try:
        import msoffcrypto
        of = msoffcrypto.OfficeFile(io.BytesIO(raw))
        if of.is_encrypted():
            if not pw:
                sys.exit("O Excel está protegido: define XLSX_PASSWORD.")
            of.load_key(password=pw)
            out = io.BytesIO(); of.decrypt(out); raw = out.getvalue()
    except ImportError:
        pass
    return openpyxl.load_workbook(io.BytesIO(raw), data_only=True)


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    xlsx, export_dir = sys.argv[1], sys.argv[2]
    out_dir = sys.argv[3] if len(sys.argv) > 3 else "importacao"
    os.makedirs(os.path.join(out_dir, "docs"), exist_ok=True)

    wb = abrir(xlsx)
    nome = next((n for n in wb.sheetnames if n.lower().startswith("paric") or n.lower().startswith("partic")), None)
    if not nome:
        sys.exit("Não encontrei o separador das particularidades.")
    ws = wb[nome]

    app = {}
    for f in os.listdir(export_dir):
        if f.endswith(".json") and f[:4].isdigit():
            app[f[:-5]] = json.load(open(os.path.join(export_dir, f), encoding="utf-8"))
    vpath = os.path.join(export_dir, "versoes.json")
    versoes = json.load(open(vpath)) if os.path.exists(vpath) else {}

    s = lambda v: "" if v is None else str(v).strip()
    agora = datetime.datetime.now().isoformat(timespec="seconds")
    writes, conflitos, novos, atualizados = [], [], 0, 0
    for r in ws.iter_rows(min_row=2, values_only=True):
        d = r[0]
        if not isinstance(d, datetime.datetime):
            continue
        rob, mar = s(r[1] if len(r) > 1 else None), s(r[2] if len(r) > 2 else None)
        if not rob and not mar:
            continue
        iso = d.date().isoformat()
        cur = app.get(iso)
        if cur is None:
            doc = {"date": iso, "roberto": rob, "marina": mar, "updatedAt": agora}
            novos += 1
        else:
            doc = dict(cur); mudou = False
            for quem, val in (("roberto", rob), ("marina", mar)):
                atual = (cur.get(quem) or "").strip()
                if val and val != atual:
                    if not atual:
                        doc[quem] = val; mudou = True
                    else:
                        conflitos.append(f"{iso} {quem}:\n  app:   {atual}\n  excel: {val}\n")
            if not mudou:
                continue
            doc["updatedAt"] = agora; atualizados += 1
        fp = os.path.abspath(os.path.join(out_dir, "docs", iso + ".json"))
        json.dump(doc, open(fp, "w", encoding="utf-8"), ensure_ascii=False)
        w = {"op": "set", "collection": "diario", "doc_id": iso, "file_path": fp}
        if cur is not None and iso in versoes:
            w["if_version"] = versoes[iso]
        writes.append(w)

    for k in range(0, len(writes), 50):
        json.dump(writes[k:k + 50], open(os.path.join(out_dir, f"lote_{k // 50 + 1}.json"), "w"), indent=1)
    if conflitos:
        open(os.path.join(out_dir, "conflitos.txt"), "w", encoding="utf-8").write("\n".join(conflitos))
    print(f"Novos: {novos} · Completados: {atualizados} · Conflitos (não mexidos): {len(conflitos)}")
    print(f"Lotes em {out_dir}/lote_N.json — enviar cada um com ArtifactData action 'batch' (campo writes).")


if __name__ == "__main__":
    main()
