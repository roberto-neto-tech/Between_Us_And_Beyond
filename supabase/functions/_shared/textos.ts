// Textos dos avisos (push). Nunca incluem texto escrito pelo utilizador (diário, momentos).
export type Tratamento = "he" | "she" | "neutral";
export type TipoAviso = "partner_wrote" | "revealed" | "reminder";

const TITULO = "Diário a dois";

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

/** A mensagem para o serviço de avisos do Expo. Em `data` só vão o tipo (`type`) e o dia (`day`), nunca texto de alguém. */
export function mensagemPush(to: string, tipo: TipoAviso, dados: Record<string, unknown>): Record<string, unknown> {
  const { title, body } = textoAviso(tipo, dados);
  return { to, title, body, sound: "default", channelId: CANAL_ANDROID, data: { type: tipo, day: dados.day ?? null } };
}
