import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { mensagemPush, textoAviso } from "./textos.ts";

const T = "Diário a dois";
const casos: Array<[string, "par_escreveu" | "revelado" | "lembrete", Record<string, unknown>, string]> = [
  ["par_escreveu ele", "par_escreveu", { autor_nome: "Roberto", autor_tratamento: "ele" }, "O Roberto já escreveu a dele 💛"],
  ["par_escreveu ela", "par_escreveu", { autor_nome: "Marina", autor_tratamento: "ela" }, "A Marina já escreveu a dela 💛"],
  ["par_escreveu neutro", "par_escreveu", { autor_nome: "Alex", autor_tratamento: "neutro" }, "Alex já escreveu a de hoje 💛"],
  ["revelado ele", "revelado", { autor_nome: "Roberto", autor_tratamento: "ele" }, "Já podes ver o que o Roberto escreveu ❤"],
  ["revelado ela", "revelado", { autor_nome: "Marina", autor_tratamento: "ela" }, "Já podes ver o que a Marina escreveu ❤"],
  ["revelado neutro", "revelado", { autor_nome: "Alex", autor_tratamento: "neutro" }, "Já podes ver o que Alex escreveu ❤"],
  ["lembrete ele", "lembrete", { par_nome: "Roberto", par_tratamento: "ele" }, "O que amaste hoje no Roberto?"],
  ["lembrete ela", "lembrete", { par_nome: "Marina", par_tratamento: "ela" }, "O que amaste hoje na Marina?"],
  ["lembrete neutro", "lembrete", { par_nome: "Alex", par_tratamento: "neutro" }, "O que amaste hoje em Alex?"],
  ["lembrete sem par", "lembrete", {}, "Escreve a particularidade de hoje ✍️"],
  ["par_escreveu sem nome", "par_escreveu", {}, "O teu par já escreveu a de hoje 💛"],
  ["par_escreveu nome em branco", "par_escreveu", { autor_nome: "  ", autor_tratamento: "ela" }, "O teu par já escreveu a de hoje 💛"],
  ["revelado sem nome", "revelado", { autor_tratamento: "ele" }, "Já podes ver o que o teu par escreveu ❤"],
];
for (const [nome, tipo, dados, body] of casos) {
  Deno.test(nome, () => assertEquals(textoAviso(tipo, dados), { title: T, body }));
}

Deno.test("nunca_tem_texto", () => {
  const { body, title } = textoAviso("par_escreveu", { autor_nome: "Marina", autor_tratamento: "ela", texto: "segredo" });
  assertEquals(body.includes("segredo") || title.includes("segredo"), false);
  assertStringIncludes(body, "Marina");
});

Deno.test("mensagem_push_com_canal_e_sem_texto", () => {
  const m = mensagemPush("ExponentPushToken[abc]", "revelado", { autor_nome: "Marina", autor_tratamento: "ela", dia: "2026-12-13", texto: "segredo" });
  assertEquals(m, {
    to: "ExponentPushToken[abc]",
    title: T,
    body: "Já podes ver o que a Marina escreveu ❤",
    sound: "default",
    // o canal que a app cria no Android (mobile/src/lib/avisos.ts → CANAL_AVISOS)
    channelId: "default",
    data: { tipo: "revelado", dia: "2026-12-13" },
  });
  assertEquals(JSON.stringify(m).includes("segredo"), false);
});

Deno.test("mensagem_push_sem_dia", () => {
  assertEquals(mensagemPush("ExponentPushToken[abc]", "lembrete", {}).data, { tipo: "lembrete", dia: null });
});
