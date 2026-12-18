import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { mensagemPush, textoAviso, type TipoAviso } from "./textos.ts";

const T = "Diário a dois";
const casos: Array<[string, TipoAviso, Record<string, unknown>, string]> = [
  ["partner_wrote ele", "partner_wrote", { author_name: "Roberto", author_pronoun: "he" }, "O Roberto já escreveu a dele 💛"],
  ["partner_wrote ela", "partner_wrote", { author_name: "Marina", author_pronoun: "she" }, "A Marina já escreveu a dela 💛"],
  ["partner_wrote neutro", "partner_wrote", { author_name: "Alex", author_pronoun: "neutral" }, "Alex já escreveu a de hoje 💛"],
  ["revealed ele", "revealed", { author_name: "Roberto", author_pronoun: "he" }, "Já podes ver o que o Roberto escreveu ❤"],
  ["revealed ela", "revealed", { author_name: "Marina", author_pronoun: "she" }, "Já podes ver o que a Marina escreveu ❤"],
  ["revealed neutro", "revealed", { author_name: "Alex", author_pronoun: "neutral" }, "Já podes ver o que Alex escreveu ❤"],
  ["reminder ele", "reminder", { partner_name: "Roberto", partner_pronoun: "he" }, "O que amaste hoje no Roberto?"],
  ["reminder ela", "reminder", { partner_name: "Marina", partner_pronoun: "she" }, "O que amaste hoje na Marina?"],
  ["reminder neutro", "reminder", { partner_name: "Alex", partner_pronoun: "neutral" }, "O que amaste hoje em Alex?"],
  ["reminder sem par", "reminder", {}, "Escreve a particularidade de hoje ✍️"],
  ["partner_wrote sem nome", "partner_wrote", {}, "O teu par já escreveu a de hoje 💛"],
  ["partner_wrote nome em branco", "partner_wrote", { author_name: "  ", author_pronoun: "she" }, "O teu par já escreveu a de hoje 💛"],
  ["revealed sem nome", "revealed", { author_pronoun: "he" }, "Já podes ver o que o teu par escreveu ❤"],
];
for (const [nome, tipo, dados, body] of casos) {
  Deno.test(nome, () => assertEquals(textoAviso(tipo, dados), { title: T, body }));
}

const P = "Perguntas às cegas";
const casosPerguntas: Array<[string, TipoAviso, Record<string, unknown>, string]> = [
  ["partner_answered ele", "partner_answered", { author_name: "Roberto", author_pronoun: "he", question_id: "q1" }, "O Roberto respondeu a uma pergunta · responde para ver"],
  ["partner_answered ela", "partner_answered", { author_name: "Marina", author_pronoun: "she", question_id: "q1" }, "A Marina respondeu a uma pergunta · responde para ver"],
  ["partner_answered neutro", "partner_answered", { author_name: "Alex", author_pronoun: "neutral", question_id: "q1" }, "Alex respondeu a uma pergunta · responde para ver"],
  ["partner_answered sem nome", "partner_answered", { question_id: "q1" }, "O teu par respondeu a uma pergunta · responde para ver"],
  ["answers_revealed", "answers_revealed", { author_name: "Marina", author_pronoun: "she", question_id: "q1" }, "As vossas respostas estão reveladas"],
  ["answers_revealed sem nome", "answers_revealed", {}, "As vossas respostas estão reveladas"],
];
for (const [nome, tipo, dados, body] of casosPerguntas) {
  Deno.test(nome, () => assertEquals(textoAviso(tipo, dados), { title: P, body }));
}

const C = "Cápsulas do tempo";
const casosCapsulas: Array<[string, TipoAviso, Record<string, unknown>, string]> = [
  ["capsule_ready", "capsule_ready", { capsule_id: "c1" }, "Tens uma cápsula para abrir 💌"],
  ["capsule_opened ele", "capsule_opened", { author_name: "Roberto", author_pronoun: "he" }, "O Roberto abriu a tua cápsula ❤"],
  ["capsule_opened ela", "capsule_opened", { author_name: "Marina", author_pronoun: "she" }, "A Marina abriu a tua cápsula ❤"],
  ["capsule_opened neutro", "capsule_opened", { author_name: "Alex", author_pronoun: "neutral" }, "Alex abriu a tua cápsula ❤"],
  ["capsule_opened sem nome", "capsule_opened", {}, "O teu par abriu a tua cápsula ❤"],
];
for (const [nome, tipo, dados, body] of casosCapsulas) {
  Deno.test(nome, () => assertEquals(textoAviso(tipo, dados), { title: C, body }));
}

Deno.test("nunca_tem_texto", () => {
  const { body, title } = textoAviso("partner_wrote", { author_name: "Marina", author_pronoun: "she", text: "segredo" });
  assertEquals(body.includes("segredo") || title.includes("segredo"), false);
  assertStringIncludes(body, "Marina");
});

Deno.test("mensagem_push_com_canal_e_sem_texto", () => {
  const m = mensagemPush("ExponentPushToken[abc]", "revealed", { author_name: "Marina", author_pronoun: "she", day: "2026-12-13", text: "segredo" });
  assertEquals(m, {
    to: "ExponentPushToken[abc]",
    title: T,
    body: "Já podes ver o que a Marina escreveu ❤",
    sound: "default",
    // o canal que a app cria no Android (mobile/src/lib/avisos.ts → CANAL_AVISOS)
    channelId: "default",
    data: { kind: "revealed", day: "2026-12-13" },
  });
  assertEquals(JSON.stringify(m).includes("segredo"), false);
});

Deno.test("mensagem_push_sem_dia", () => {
  assertEquals(mensagemPush("ExponentPushToken[abc]", "reminder", {}).data, { kind: "reminder", day: null });
});

Deno.test("mensagem_push_pergunta", () => {
  const m = mensagemPush("ExponentPushToken[abc]", "partner_answered", {
    author_name: "Marina",
    author_pronoun: "she",
    question_id: "q1",
    body: "segredo",
  });
  assertEquals(m, {
    to: "ExponentPushToken[abc]",
    title: P,
    body: "A Marina respondeu a uma pergunta · responde para ver",
    sound: "default",
    channelId: "default",
    data: { kind: "partner_answered", day: null, question_id: "q1" },
  });
  assertEquals(JSON.stringify(m).includes("segredo"), false);
});

Deno.test("mensagem_push_pergunta_id_estranho", () => {
  // `question_id` só segue quando é texto; os tipos antigos ficam sem a chave
  assertEquals(mensagemPush("ExponentPushToken[abc]", "answers_revealed", { question_id: 7 }).data, { kind: "answers_revealed", day: null });
  assertEquals("question_id" in (mensagemPush("ExponentPushToken[abc]", "reminder", {}).data as object), false);
});

Deno.test("mensagem_push_capsula_sem_titulo", () => {
  // o toque abre a lista das cápsulas: nem o id, nem o título, nem a carta seguem no aviso
  const m = mensagemPush("ExponentPushToken[abc]", "capsule_ready", { capsule_id: "c1", title: "segredo", body: "segredo" });
  assertEquals(m, {
    to: "ExponentPushToken[abc]",
    title: C,
    body: "Tens uma cápsula para abrir 💌",
    sound: "default",
    channelId: "default",
    data: { kind: "capsule_ready", day: null },
  });
  assertEquals(JSON.stringify(m).includes("segredo"), false);
  const aberta = mensagemPush("ExponentPushToken[abc]", "capsule_opened", { author_name: "Marina", author_pronoun: "she", title: "segredo" });
  assertEquals(aberta.data, { kind: "capsule_opened", day: null });
  assertEquals(JSON.stringify(aberta).includes("segredo"), false);
});
