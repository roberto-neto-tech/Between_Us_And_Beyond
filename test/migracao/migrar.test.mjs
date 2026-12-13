// Testes da migração com um cliente Supabase falso e a cópia de exemplo (dados fictícios).
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { lerBackup, encontrarEspaco, migrar } from "../../scripts/migracao/migrar.mjs";
import { criarFalso, ROBERTO, MARINA, ESPACO } from "./supabase-falso.mjs";

const exemplo = join(dirname(fileURLToPath(import.meta.url)), "backup-exemplo");
const emails = { roberto: "roberto@exemplo.test", marina: "marina@exemplo.test" };
const calado = () => {};
const correr = (supabase, extra = {}) => migrar({ supabase, backup: exemplo, emails, log: calado, ...extra });

function copiaDoExemplo(t) {
  const pasta = mkdtempSync(join(tmpdir(), "migracao-"));
  cpSync(exemplo, pasta, { recursive: true });
  t.after(() => rmSync(pasta, { recursive: true, force: true }));
  return pasta;
}

test("lerBackup: o id é o nome do ficheiro e os ficheiros escondidos ficam de fora", () => {
  const b = lerBackup(exemplo);
  assert.deepEqual(b.diario.map((d) => d.id), ["2026-08-14", "2026-08-16"]);
  assert.deepEqual(b.momentos.map((m) => m.id), ["m1"]);
  assert.deepEqual(b.outras, []);
});

test("lerBackup: pasta sem db/diario diz o que fazer", () => {
  assert.throws(() => lerBackup(join(exemplo, "imagens")), /--backup/);
});

test("encontrarEspaco: emails sem olhar a maiúsculas, os dois no mesmo espaço ativo", async () => {
  const r = await encontrarEspaco(criarFalso(), emails);
  assert.deepEqual(r, { ids: { roberto: ROBERTO, marina: MARINA }, espacoId: ESPACO });
});

test("encontrarEspaco: procura em todas as páginas de utilizadores", async () => {
  const outros = Array.from({ length: 1000 }, (_, i) => ({ id: `u${i}`, email: `u${i}@exemplo.test` }));
  const falso = criarFalso({ utilizadores: [...outros, { id: ROBERTO, email: emails.roberto }, { id: MARINA, email: emails.marina }] });
  const r = await encontrarEspaco(falso, emails);
  assert.equal(r.ids.marina, MARINA);
  assert.equal(falso.chamadas.listUsers, 6);
});

test("encontrarEspaco: conta em falta, espaços diferentes, espaço fechado e emails iguais", async () => {
  await assert.rejects(encontrarEspaco(criarFalso({ utilizadores: [{ id: ROBERTO, email: emails.roberto }] }), emails), /marina@exemplo\.test/);
  await assert.rejects(encontrarEspaco(criarFalso({ membros: [
    { espaco_id: ESPACO, user_id: ROBERTO, estado: "ativo" },
    { espaco_id: "outro", user_id: MARINA, estado: "ativo" },
  ] }), emails), /mesmo espaço/);
  await assert.rejects(encontrarEspaco(criarFalso({ membros: [
    { espaco_id: ESPACO, user_id: ROBERTO, estado: "ativo" },
    { espaco_id: ESPACO, user_id: MARINA, estado: "saiu" },
  ] }), emails), /espaço/);
  await assert.rejects(encontrarEspaco(criarFalso({ espacos: [{ id: ESPACO, fechado: true }] }), emails), /fechado/);
  await assert.rejects(encontrarEspaco(criarFalso(), { roberto: emails.roberto, marina: emails.roberto }), /diferentes/);
});

test("ensaio (sem aplicar): mostra o resumo e não escreve nada", async () => {
  const falso = criarFalso();
  const linhas = [];
  const r = await correr(falso, { log: (s) => linhas.push(s) });
  assert.deepEqual(r.resumo, { dias: 2, metades: 3, momentos: 1, imagens: 2 });
  assert.ok(linhas.some((l) => l.includes("2 dias → 3 metades; 1 momento; 2 imagens")), linhas.join("\n"));
  assert.equal(r.aplicado, false);
  assert.equal(falso.chamadas.upsert.length, 0);
  assert.equal(falso.chamadas.upload.length, 0);
  assert.equal(falso.tabelas.diario.length, 0);
});

test("aplicar: grava o diário, envia as fotos antes de gravar o momento", async () => {
  const falso = criarFalso();
  const r = await correr(falso, { aplicar: true });
  assert.deepEqual(r.erros, []);
  assert.equal(r.aplicado, true);

  assert.equal(falso.tabelas.diario.length, 3);
  assert.ok(falso.tabelas.diario.every((l) => l.sempre_visivel === true && l.espaco_id === ESPACO));
  assert.deepEqual(falso.tabelas.diario.map((l) => [l.dia, l.autor_id]).sort(), [
    ["2026-08-14", ROBERTO], ["2026-08-14", MARINA], ["2026-08-16", ROBERTO],
  ].sort());
  assert.equal(falso.tabelas.diario.find((l) => l.autor_id === MARINA).texto, "Trouxeste-me chá sem eu pedir.");
  assert.ok(falso.chamadas.upsert.filter((c) => c.tabela === "diario").every((c) => c.onConflict === "espaco_id,autor_id,dia"));

  assert.equal(falso.tabelas.momentos.length, 1);
  const m = falso.tabelas.momentos[0];
  assert.equal(m.legado_id, "m1");
  assert.equal(m.autor_id, MARINA);
  assert.deepEqual(m.extra, { pais: "PT" });
  assert.deepEqual(m.fotos, [`${ESPACO}/${MARINA}/${"a".repeat(32)}.jpg`, `${ESPACO}/${MARINA}/${"b".repeat(32)}.jpg`]);
  assert.ok(falso.chamadas.upsert.filter((c) => c.tabela === "momentos").every((c) => c.onConflict === "espaco_id,legado_id"));

  assert.deepEqual([...falso.ficheiros.keys()].sort(), [...m.fotos].sort());
  for (const u of falso.chamadas.upload) {
    assert.equal(u.bucket, "fotos");
    assert.deepEqual(u.opcoes, { upsert: true, contentType: "image/jpeg" });
    assert.equal(u.tabelaMomentos, 0, "as fotos sobem antes de a linha do momento existir");
  }
  assert.deepEqual(r.gravado, { metades: 3, momentos: 1, imagens: 2 });
});

test("correr duas vezes não duplica nem volta a escrever", async () => {
  const falso = criarFalso();
  await correr(falso, { aplicar: true });
  const antes = structuredClone(falso.tabelas);
  const [upserts, uploads] = [falso.chamadas.upsert.length, falso.chamadas.upload.length];
  const r = await correr(falso, { aplicar: true });
  assert.deepEqual(r.erros, []);
  assert.deepEqual(falso.tabelas, antes);
  assert.equal(falso.chamadas.upsert.length, upserts);
  assert.equal(falso.chamadas.upload.length, uploads);
  assert.deepEqual(r.gravado, { metades: 0, momentos: 0, imagens: 0 });
  assert.deepEqual(r.diario, { novos: 0, iguais: 3, diferentes: 0 });
  assert.deepEqual(r.momentos, { novos: 0, iguais: 1, diferentes: 0 });
});

test("o que foi mudado na app nova não é substituído (só com substituir)", async () => {
  const falso = criarFalso();
  await correr(falso, { aplicar: true });
  falso.tabelas.diario.find((l) => l.autor_id === MARINA).texto = "Editado na app nova.";
  falso.tabelas.diario.find((l) => l.dia === "2026-08-16").apagado = true;
  falso.tabelas.momentos[0].titulo = "Título novo";

  const linhas = [];
  const r = await correr(falso, { aplicar: true, log: (s) => linhas.push(s) });
  assert.deepEqual(r.diario, { novos: 0, iguais: 1, diferentes: 2 });
  assert.deepEqual(r.momentos, { novos: 0, iguais: 0, diferentes: 1 });
  assert.equal(falso.tabelas.diario.find((l) => l.autor_id === MARINA).texto, "Editado na app nova.");
  assert.equal(falso.tabelas.momentos[0].titulo, "Título novo");
  assert.ok(linhas.some((l) => l.includes("--substituir")));
  assert.ok(!linhas.join("\n").includes("Editado na app nova."), "nunca mostra o texto do diário");

  const r2 = await correr(falso, { aplicar: true, substituir: true });
  assert.deepEqual(r2.erros, []);
  const marina = falso.tabelas.diario.find((l) => l.autor_id === MARINA);
  assert.equal(marina.texto, "Trouxeste-me chá sem eu pedir.");
  assert.equal(falso.tabelas.diario.find((l) => l.dia === "2026-08-16").apagado, false);
  assert.equal(falso.tabelas.momentos[0].titulo, "Piquenique no jardim inventado");
  assert.equal(falso.tabelas.diario.length, 3);
  assert.equal(falso.tabelas.momentos.length, 1);
});

test("se uma foto falha, o momento não é gravado; o resto continua e o erro diz qual", async () => {
  const falso = criarFalso({ falhas: { upload: (c) => (c.includes("bbbb") ? "rede em baixo" : null) } });
  const r = await correr(falso, { aplicar: true });
  assert.equal(falso.tabelas.momentos.length, 0);
  assert.equal(falso.tabelas.diario.length, 3);
  assert.equal(r.erros.length, 1);
  assert.match(r.erros[0], /m1/);
  assert.match(r.erros[0], /rede em baixo/);
  assert.deepEqual(r.gravado, { metades: 3, momentos: 0, imagens: 1 });

  // na corrida seguinte, já sem falha, o momento entra
  const falso2 = criarFalso({ diario: falso.tabelas.diario });
  const r2 = await correr(falso2, { aplicar: true });
  assert.deepEqual(r2.erros, []);
  assert.equal(falso2.tabelas.momentos.length, 1);
});

test("se o diário falha, diz que dias e continua para os momentos", async () => {
  const falso = criarFalso({ falhas: { upsert: (t) => (t === "diario" ? "tempo esgotado" : null) } });
  const r = await correr(falso, { aplicar: true });
  assert.equal(falso.tabelas.diario.length, 0);
  assert.equal(falso.tabelas.momentos.length, 1);
  assert.equal(r.erros.length, 1);
  assert.match(r.erros[0], /2026-08-14.*2026-08-16.*tempo esgotado/);
});

test("imagem em falta ou que não é JPEG: para antes de escrever o que quer que seja", async (t) => {
  const pasta = copiaDoExemplo(t);
  rmSync(join(pasta, "imagens", "a".repeat(32) + ".jpg"));
  writeFileSync(join(pasta, "imagens", "b".repeat(32) + ".jpg"), "isto não é uma imagem");
  const falso = criarFalso();
  await assert.rejects(migrar({ supabase: falso, backup: pasta, emails, aplicar: true, log: calado }), (e) => {
    assert.match(e.message, /m1/);
    assert.match(e.message, /falta/);
    assert.match(e.message, /JPEG/);
    return true;
  });
  assert.equal(falso.chamadas.upsert.length, 0);
  assert.equal(falso.chamadas.upload.length, 0);

  // no ensaio os problemas aparecem no resultado, sem rebentar
  const r = await migrar({ supabase: falso, backup: pasta, emails, log: calado });
  assert.equal(r.problemas.length, 2);
});

test("texto do diário acima do limite: para antes de escrever", async (t) => {
  const pasta = copiaDoExemplo(t);
  writeFileSync(join(pasta, "db", "diario", "2026-08-20.json"), JSON.stringify({ date: "2026-08-20", roberto: "x".repeat(2001), marina: "" }));
  const falso = criarFalso();
  await assert.rejects(migrar({ supabase: falso, backup: pasta, emails, aplicar: true, log: calado }), /2026-08-20.*2000/s);
  assert.equal(falso.chamadas.upsert.length, 0);
});
