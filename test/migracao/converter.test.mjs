// Testes do conversor da migração (dados fictícios).
import test from "node:test";
import assert from "node:assert/strict";
import { converterDiario, converterMomentos } from "../../scripts/migracao/converter.mjs";

const ids = { roberto: "11111111-1111-4111-8111-111111111111", marina: "22222222-2222-4222-8222-222222222222" };
const espaco = "99999999-9999-4999-8999-999999999999";

test("dia com as duas metades dá 2 linhas sempre visíveis", () => {
  const linhas = converterDiario([{ date: "2026-08-14", roberto: "Um.", marina: "  Dois.  " }], ids, espaco);
  assert.deepEqual(linhas, [
    { space_id: espaco, author_id: ids.roberto, day: "2026-08-14", text: "Um.", always_visible: true },
    { space_id: espaco, author_id: ids.marina, day: "2026-08-14", text: "Dois.", always_visible: true },
  ]);
});

test("dia só com o Roberto dá 1 linha", () => {
  const linhas = converterDiario([{ date: "2026-08-16", roberto: "Só eu." }], ids, espaco);
  assert.equal(linhas.length, 1);
  assert.equal(linhas[0].author_id, ids.roberto);
  assert.equal(linhas[0].always_visible, true);
});

test("metade só com espaços é ignorada", () => {
  const linhas = converterDiario([{ date: "2026-08-17", roberto: "  ", marina: "Olá." }], ids, espaco);
  assert.deepEqual(linhas.map((l) => l.author_id), [ids.marina]);
});

test("o dia fica exatamente como na app antiga (sem fusos)", () => {
  const linhas = converterDiario([{ date: "2026-01-01", roberto: "x" }, { date: "2026-12-31", marina: "y" }], ids, espaco);
  assert.deepEqual(linhas.map((l) => l.day), ["2026-01-01", "2026-12-31"]);
});

const momento = {
  id: "m1", titulo: " Piquenique ", categoria: "Passeio", data: "2026-07-04", local: "Jardim", pais: "PT",
  companhia: "", texto: "Pão e queijo.", mapa: "", fotos: ["a".repeat(32), "b".repeat(32)], autor: "marina",
};

test("momento: campos, legacy_id e extra só com chaves com valor", () => {
  const [{ linha, imagens }] = converterMomentos([momento], ids, espaco);
  assert.deepEqual(linha, {
    space_id: espaco, author_id: ids.marina, legacy_id: "m1", title: "Piquenique", day: "2026-07-04",
    category: "Passeio", location: "Jardim", text: "Pão e queijo.",
    photos: [`${espaco}/${ids.marina}/${"a".repeat(32)}.jpg`, `${espaco}/${ids.marina}/${"b".repeat(32)}.jpg`],
    extra: { pais: "PT" },
  });
  assert.deepEqual(imagens, ["a".repeat(32), "b".repeat(32)]);
});

test("momento: o caminho da foto tem exatamente duas pastas (espaço/autor)", () => {
  const [{ linha }] = converterMomentos([momento], ids, espaco);
  for (const f of linha.photos) {
    const partes = f.split("/");
    assert.equal(partes.length, 3);
    assert.deepEqual(partes.slice(0, 2), [espaco, ids.marina]);
  }
});

test("momento: autor desconhecido (ou em falta) fica do Roberto", () => {
  const r = converterMomentos([{ ...momento, autor: "alguem" }, { ...momento, id: "m2", autor: undefined }], ids, espaco);
  for (const { linha } of r) {
    assert.equal(linha.author_id, ids.roberto);
    assert.ok(linha.photos.every((f) => f.startsWith(`${espaco}/${ids.roberto}/`)));
  }
});

test("momento: sem fotos e com campos vazios", () => {
  const [{ linha, imagens }] = converterMomentos(
    [{ id: "m3", titulo: "Só título", data: "2026-02-02", categoria: "", local: " ", texto: "", autor: "roberto" }], ids, espaco);
  assert.deepEqual(imagens, []);
  assert.deepEqual(linha.photos, []);
  assert.deepEqual(linha.extra, {});
  assert.equal(linha.category, null);
  assert.equal(linha.location, null);
  assert.equal(linha.text, null);
});
