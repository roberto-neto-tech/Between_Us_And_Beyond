// Textos dos avisos (push). Nunca incluem texto escrito pelo utilizador (diário, momentos, perguntas, respostas, cápsulas).
export type Tratamento = "he" | "she" | "neutral";
export type TipoAviso = "partner_wrote" | "revealed" | "reminder" | "partner_answered" | "answers_revealed"
  | "capsule_ready" | "capsule_opened";

const TITULO = "Diário a dois";
const TITULO_PERGUNTAS = "Perguntas às cegas";
const TITULO_CAPSULAS = "Cápsulas do tempo";

function tratamento(v: unknown): Tratamento {
  return v === "he" || v === "she" ? v : "neutral";
}
function nomeDe(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export function textoAviso(
  tipo: TipoAviso,
  dados: Record<string, unknown>,
): { title: string; body: string } {
  if (tipo === "partner_wrote") {
    const n = nomeDe(dados.author_name);
    // sem nome (a conta foi apagada entretanto): texto genérico, como no lembrete
    if (!n) return { title: TITULO, body: "O teu par já escreveu a de hoje 💛" };
    const t = tratamento(dados.author_pronoun);
    const body = t === "he" ? `O ${n} já escreveu a dele 💛`
      : t === "she" ? `A ${n} já escreveu a dela 💛`
      : `${n} já escreveu a de hoje 💛`;
    return { title: TITULO, body };
  }
  if (tipo === "revealed") {
    const n = nomeDe(dados.author_name);
    if (!n) return { title: TITULO, body: "Já podes ver o que o teu par escreveu ❤" };
    const t = tratamento(dados.author_pronoun);
    const body = t === "he" ? `Já podes ver o que o ${n} escreveu ❤`
      : t === "she" ? `Já podes ver o que a ${n} escreveu ❤`
      : `Já podes ver o que ${n} escreveu ❤`;
    return { title: TITULO, body };
  }
  if (tipo === "partner_answered") {
    const resto = "respondeu a uma pergunta · responde para ver";
    const n = nomeDe(dados.author_name);
    if (!n) return { title: TITULO_PERGUNTAS, body: `O teu par ${resto}` };
    const t = tratamento(dados.author_pronoun);
    const body = t === "he" ? `O ${n} ${resto}` : t === "she" ? `A ${n} ${resto}` : `${n} ${resto}`;
    return { title: TITULO_PERGUNTAS, body };
  }
  if (tipo === "answers_revealed") {
    return { title: TITULO_PERGUNTAS, body: "As vossas respostas estão reveladas" };
  }
  if (tipo === "capsule_ready") {
    return { title: TITULO_CAPSULAS, body: "Tens uma cápsula para abrir 💌" };
  }
  if (tipo === "capsule_opened") {
    const resto = "abriu a tua cápsula ❤";
    const n = nomeDe(dados.author_name);
    if (!n) return { title: TITULO_CAPSULAS, body: `O teu par ${resto}` };
    const t = tratamento(dados.author_pronoun);
    const body = t === "he" ? `O ${n} ${resto}` : t === "she" ? `A ${n} ${resto}` : `${n} ${resto}`;
    return { title: TITULO_CAPSULAS, body };
  }
  const n = nomeDe(dados.partner_name);
  if (!n) return { title: TITULO, body: "Escreve a particularidade de hoje ✍️" };
  const t = tratamento(dados.partner_pronoun);
  const body = t === "he" ? `O que amaste hoje no ${n}?`
    : t === "she" ? `O que amaste hoje na ${n}?`
    : `O que amaste hoje em ${n}?`;
  return { title: TITULO, body };
}

/** Canal de avisos no Android: o mesmo nome que a app cria (`CANAL_AVISOS` em mobile/src/lib/avisos.ts). */
export const CANAL_ANDROID = "default";

/**
 * A mensagem para o serviço de avisos do Expo. Em `data` só vão o tipo (`kind`), o dia (`day`) e,
 * nos avisos das perguntas, o id da pergunta (`question_id`); nunca texto de alguém. Os avisos das
 * cápsulas não levam o id da cápsula: o toque abre a lista.
 */
export function mensagemPush(to: string, tipo: TipoAviso, dados: Record<string, unknown>): Record<string, unknown> {
  const { title, body } = textoAviso(tipo, dados);
  const data: Record<string, unknown> = { kind: tipo, day: dados.day ?? null };
  if (typeof dados.question_id === "string") data.question_id = dados.question_id;
  return { to, title, body, sound: "default", channelId: CANAL_ANDROID, data };
}
