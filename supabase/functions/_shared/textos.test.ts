import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { textoAviso } from "./textos.ts";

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
];
for (const [nome, tipo, dados, body] of casos) {
  Deno.test(nome, () => assertEquals(textoAviso(tipo, dados), { title: T, body }));
}

Deno.test("nunca_tem_texto", () => {
  const { body, title } = textoAviso("par_escreveu", { autor_nome: "Marina", autor_tratamento: "ela", texto: "segredo" });
  assertEquals(body.includes("segredo") || title.includes("segredo"), false);
  assertStringIncludes(body, "Marina");
});
