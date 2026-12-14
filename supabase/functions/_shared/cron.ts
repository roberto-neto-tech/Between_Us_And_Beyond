// Quem pode chamar as funções do pg_cron (send-notifications e cleanup-photos). Sem dependências, para se testar.
// Estas funções têm `verify_jwt = false` em supabase/config.toml: a verificação é toda feita aqui.

async function resumo(v: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)));
}

/** Compara dois textos em tempo constante (pelos resumos SHA-256, para o comprimento também não se notar). */
export async function igual(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([resumo(a), resumo(b)]);
  let r = 0;
  for (let i = 0; i < x.length; i++) r |= x[i] ^ y[i];
  return r === 0;
}

function bearer(req: Request): string | null {
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "");
  return m ? m[1] : null;
}

/**
 * O pedido vem do pg_cron (ou de alguém com a chave de serviço)? Aceita:
 * - o cabeçalho `x-cron-secret` igual à variável `CRON_SECRET` (o caminho normal, com o segredo do vault);
 * - `Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>`, para chamar à mão.
 * Uma variável vazia ou em falta nunca autoriza ninguém.
 */
export async function autorizadoCron(
  req: Request,
  env: { get(nome: string): string | undefined } = Deno.env,
): Promise<boolean> {
  const segredo = env.get("CRON_SECRET") ?? "";
  const recebido = req.headers.get("x-cron-secret") ?? "";
  // as duas comparações fazem-se sempre, para o tempo não dizer qual falhou
  const peloSegredo = (await igual(recebido, segredo)) && segredo.length > 0 && recebido.length > 0;
  const chave = env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const t = bearer(req) ?? "";
  const pelaChave = (await igual(t, chave)) && chave.length > 0 && t.length > 0;
  return peloSegredo || pelaChave;
}
