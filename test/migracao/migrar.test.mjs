// Testes da migração com um cliente Supabase falso e a cópia de exemplo (dados fictícios).
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { lerBackup, encontrarEspaco, migrar, MAX_BYTES_FOTO } from "../../scripts/migracao/migrar.mjs";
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
    { space_id: ESPACO, user_id: ROBERTO, status: "active" },
    { space_id: "outro", user_id: MARINA, status: "active" },
  ] }), emails), /mesmo espaço/);
  await assert.rejects(encontrarEspaco(criarFalso({ membros: [
    { space_id: ESPACO, user_id: ROBERTO, status: "active" },
    { space_id: ESPACO, user_id: MARINA, status: "left" },
  ] }), emails), /espaço/);
  await assert.rejects(encontrarEspaco(criarFalso({ espacos: [{ id: ESPACO, closed: true }] }), emails), /fechado/);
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
  assert.equal(falso.tabelas.diary_entries.length, 0);
});

test("aplicar: grava o diário, envia as fotos antes de gravar o momento", async () => {
  const falso = criarFalso();
  const r = await correr(falso, { aplicar: true });
  assert.deepEqual(r.erros, []);
  assert.equal(r.aplicado, true);

  assert.equal(falso.tabelas.diary_entries.length, 3);
  assert.ok(falso.tabelas.diary_entries.every((l) => l.always_visible === true && l.space_id === ESPACO));
  assert.deepEqual(falso.tabelas.diary_entries.map((l) => [l.day, l.author_id]).sort(), [
    ["2026-08-14", ROBERTO], ["2026-08-14", MARINA], ["2026-08-16", ROBERTO],
  ].sort());
  assert.equal(falso.tabelas.diary_entries.find((l) => l.author_id === MARINA).body, "Trouxeste-me chá sem eu pedir.");
  assert.ok(falso.chamadas.upsert.filter((c) => c.tabela === "diary_entries").every((c) => c.onConflict === "space_id,author_id,day"));

  assert.equal(falso.tabelas.moments.length, 1);
  const m = falso.tabelas.moments[0];
  assert.equal(m.legacy_id, "m1");
  assert.equal(m.author_id, MARINA);
  assert.deepEqual(m.extra, { pais: "PT" });
  assert.deepEqual(m.photos, [`${ESPACO}/${MARINA}/${"a".repeat(32)}.jpg`, `${ESPACO}/${MARINA}/${"b".repeat(32)}.jpg`]);
  assert.ok(falso.chamadas.upsert.filter((c) => c.tabela === "moments").every((c) => c.onConflict === "space_id,legacy_id"));

  assert.deepEqual([...falso.ficheiros.keys()].sort(), [...m.photos].sort());
  for (const u of falso.chamadas.upload) {
    assert.equal(u.bucket, "photos");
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
  assert.deepEqual(r.momentos, { novos: 0, iguais: 1, diferentes: 0, emFalta: 0 });
});

test("o que foi mudado na app nova não é substituído (só com substituir)", async () => {
  const falso = criarFalso();
  await correr(falso, { aplicar: true });
  falso.tabelas.diary_entries.find((l) => l.author_id === MARINA).body = "Editado na app nova.";
  falso.tabelas.diary_entries.find((l) => l.day === "2026-08-16").deleted = true;
  falso.tabelas.moments[0].title = "Título novo";

  const linhas = [];
  const r = await correr(falso, { aplicar: true, log: (s) => linhas.push(s) });
  assert.deepEqual(r.diario, { novos: 0, iguais: 1, diferentes: 2 });
  assert.deepEqual(r.momentos, { novos: 0, iguais: 0, diferentes: 1, emFalta: 0 });
  assert.equal(falso.tabelas.diary_entries.find((l) => l.author_id === MARINA).body, "Editado na app nova.");
  assert.equal(falso.tabelas.moments[0].title, "Título novo");
  assert.ok(linhas.some((l) => l.includes("--substituir")));
  assert.ok(!linhas.join("\n").includes("Editado na app nova."), "nunca mostra o texto do diário");

  const r2 = await correr(falso, { aplicar: true, substituir: true });
  assert.deepEqual(r2.erros, []);
  const marina = falso.tabelas.diary_entries.find((l) => l.author_id === MARINA);
  assert.equal(marina.body, "Trouxeste-me chá sem eu pedir.");
  assert.equal(falso.tabelas.diary_entries.find((l) => l.day === "2026-08-16").deleted, false);
  assert.equal(falso.tabelas.moments[0].title, "Piquenique no jardim inventado");
  assert.equal(falso.tabelas.diary_entries.length, 3);
  assert.equal(falso.tabelas.moments.length, 1);
});

test("se uma foto falha, o momento não é gravado; o resto continua e o erro diz qual", async () => {
  const falso = criarFalso({ falhas: { upload: (c) => (c.includes("bbbb") ? "rede em baixo" : null) } });
  const r = await correr(falso, { aplicar: true });
  assert.equal(falso.tabelas.moments.length, 0);
  assert.equal(falso.tabelas.diary_entries.length, 3);
  assert.equal(r.erros.length, 1);
  assert.match(r.erros[0], /m1/);
  assert.match(r.erros[0], /rede em baixo/);
  assert.deepEqual(r.gravado, { metades: 3, momentos: 0, imagens: 1 });

  // na corrida seguinte, já sem falha, o momento entra
  const falso2 = criarFalso({ diario: falso.tabelas.diary_entries });
  const r2 = await correr(falso2, { aplicar: true });
  assert.deepEqual(r2.erros, []);
  assert.equal(falso2.tabelas.moments.length, 1);
});

test("se o diário falha, diz que dias e continua para os momentos", async () => {
  const falso = criarFalso({ falhas: { upsert: (t) => (t === "diary_entries" ? "tempo esgotado" : null) } });
  const r = await correr(falso, { aplicar: true });
  assert.equal(falso.tabelas.diary_entries.length, 0);
  assert.equal(falso.tabelas.moments.length, 1);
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

test("foto acima dos 5 MB do bucket: para antes de escrever e diz o nome e o tamanho, nunca o conteúdo", async (t) => {
  const pasta = copiaDoExemplo(t);
  const jpeg = (bytes) => { const b = Buffer.alloc(bytes, 0x41); b.set([0xff, 0xd8, 0xff]); return b; };
  writeFileSync(join(pasta, "imagens", "a".repeat(32) + ".jpg"), jpeg(MAX_BYTES_FOTO + 1));
  writeFileSync(join(pasta, "imagens", "b".repeat(32) + ".jpg"), jpeg(MAX_BYTES_FOTO)); // no limite ainda passa
  const falso = criarFalso();
  await assert.rejects(migrar({ supabase: falso, backup: pasta, emails, aplicar: true, log: calado }), (e) => {
    assert.match(e.message, /m1/);
    assert.ok(e.message.includes(`${"a".repeat(32)}.jpg tem 5,1 MB e o limite é 5 MB`), e.message);
    assert.ok(!e.message.includes("b".repeat(32)), "a foto no limite não é problema");
    assert.ok(!e.message.includes("AAAA"), "o conteúdo da foto não pode aparecer");
    assert.ok(e.message.length < 1000);
    return true;
  });
  assert.equal(falso.chamadas.upsert.length, 0);
  assert.equal(falso.chamadas.upload.length, 0);

  const r = await migrar({ supabase: falso, backup: pasta, emails, log: calado });
  assert.equal(r.problemas.length, 1);
});

test("texto do diário acima do limite: para antes de escrever", async (t) => {
  const pasta = copiaDoExemplo(t);
  writeFileSync(join(pasta, "db", "diario", "2026-08-20.json"), JSON.stringify({ date: "2026-08-20", roberto: "x".repeat(2001), marina: "" }));
  const falso = criarFalso();
  await assert.rejects(migrar({ supabase: falso, backup: pasta, emails, aplicar: true, log: calado }), /2026-08-20.*2000/s);
  assert.equal(falso.chamadas.upsert.length, 0);
});

function copiaComDoisMomentos(t) {
  const pasta = copiaDoExemplo(t);
  writeFileSync(join(pasta, "db", "momentos", "m2.json"), JSON.stringify({ titulo: "Segundo", data: "2026-07-05", autor: "roberto", fotos: ["a".repeat(32)] }));
  return pasta;
}

test("momento apagado na app nova não volta sozinho; só com substituir", async (t) => {
  const pasta = copiaComDoisMomentos(t);
  const falso = criarFalso();
  const args = { supabase: falso, backup: pasta, emails, log: calado };
  await migrar({ ...args, aplicar: true });
  assert.equal(falso.tabelas.moments.length, 2);

  falso.tabelas.moments.splice(falso.tabelas.moments.findIndex((m) => m.legacy_id === "m1"), 1);
  const [upserts, uploads] = [falso.chamadas.upsert.length, falso.chamadas.upload.length];
  const linhas = [];
  const r = await migrar({ ...args, aplicar: true, log: (s) => linhas.push(s) });
  assert.deepEqual(r.momentos, { novos: 0, iguais: 1, diferentes: 0, emFalta: 1 });
  assert.deepEqual(r.gravado, { metades: 0, momentos: 0, imagens: 0 });
  assert.equal(falso.chamadas.upsert.length, upserts);
  assert.equal(falso.chamadas.upload.length, uploads);
  assert.equal(falso.tabelas.moments.length, 1);
  assert.ok(linhas.some((l) => l.includes("em falta") && l.includes("--substituir")));
  assert.ok(linhas.some((l) => l.includes('momento "m1"')));

  const r2 = await migrar({ ...args, aplicar: true, substituir: true });
  assert.deepEqual(r2.erros, []);
  assert.deepEqual(falso.tabelas.moments.map((m) => m.legacy_id).sort(), ["m1", "m2"]);
});

test("o que é novo entra sem escrever por cima (ignoreDuplicates); só o substituir faz merge", async () => {
  const falso = criarFalso();
  await correr(falso, { aplicar: true });
  assert.ok(falso.chamadas.upsert.length >= 2);
  assert.ok(falso.chamadas.upsert.every((c) => c.ignoreDuplicates === true));

  falso.tabelas.diary_entries[0].body = "Mudado.";
  falso.tabelas.moments[0].title = "Mudado";
  falso.chamadas.upsert.length = 0;
  await correr(falso, { aplicar: true, substituir: true });
  assert.equal(falso.chamadas.upsert.length, 2);
  assert.ok(falso.chamadas.upsert.every((c) => c.ignoreDuplicates === false));
});

test("linha que apareceu entre a leitura e a escrita não é pisada", async () => {
  const falso = criarFalso();
  const selectOriginal = falso.from;
  // depois de a migração ler o diário, alguém escreve esse dia na app nova
  let lido = false;
  falso.from = (nome) => {
    const q = selectOriginal(nome);
    // os momentos leem-se depois do diário: nesta altura o diário já foi lido (vazio)
    if (nome === "moments" && !lido) { lido = true; falso.tabelas.diary_entries.push(
      { space_id: ESPACO, author_id: ROBERTO, day: "2026-08-16", body: "Escrito agora.", deleted: false, always_visible: false }); }
    return q;
  };
  await correr(falso, { aplicar: true });
  assert.equal(falso.tabelas.diary_entries.find((l) => l.day === "2026-08-16").body, "Escrito agora.");
  assert.equal(falso.tabelas.diary_entries.length, 3);
});

test("fotos juntas na app nova aparecem na linha do que está diferente", async () => {
  const falso = criarFalso();
  await correr(falso, { aplicar: true });
  falso.tabelas.moments[0].photos.push(`${ESPACO}/${MARINA}/nova.jpg`);
  const linhas = [];
  await correr(falso, { log: (s) => linhas.push(s) });
  assert.ok(linhas.some((l) => l.includes('momento "m1"') && l.includes("+1 foto na app nova")), linhas.join("\n"));
});

test("valores que não são texto são problemas, não desaparecem em silêncio", async (t) => {
  const pasta = copiaDoExemplo(t);
  writeFileSync(join(pasta, "db", "momentos", "m1.json"), JSON.stringify({
    titulo: "Com tipos errados", data: "2026-07-04", autor: "marina", mapa: { url: "x" }, pais: 351,
    fotos: ["a".repeat(32), 7],
  }));
  writeFileSync(join(pasta, "db", "diario", "2026-08-16.json"), JSON.stringify({ date: "2026-08-16", roberto: ["a"], marina: "" }));
  const falso = criarFalso();
  const r = await migrar({ supabase: falso, backup: pasta, emails, log: calado });
  const tudo = r.problemas.join("\n");
  assert.match(tudo, /"mapa" devia ser texto/);
  assert.match(tudo, /"pais" devia ser texto e é number/);
  assert.match(tudo, /"fotos" tem uma entrada/);
  assert.match(tudo, /Diário 2026-08-16: "roberto" devia ser texto e é lista/);
  await assert.rejects(migrar({ supabase: falso, backup: pasta, emails, aplicar: true, log: calado }), /Nada foi escrito/);
  assert.equal(falso.chamadas.upsert.length, 0);
  assert.equal(falso.chamadas.upload.length, 0);
});
