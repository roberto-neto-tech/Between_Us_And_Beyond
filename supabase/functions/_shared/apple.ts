// Revogar o "Sign in with Apple" ao apagar a conta (a Apple pede-o: guideline 5.1.1(v)).
// A app envia um código de autorização acabado de pedir à Apple; aqui troca-se esse código por um
// token (`/auth/token`) e revoga-se (`/auth/revoke`). Sem dependências, para se testar com um fetch falso.
//
// Variáveis: APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (o conteúdo do .p8) e APPLE_CLIENT_ID
// (o identificador da app, `com.betweenusandbeyond.app`: o código vem do botão nativo do iPhone).

const APPLE = "https://appleid.apple.com";
const ESPERA_MS = 8000;

export type ResultadoApple = "revogado" | "sem_codigo" | "sem_configuracao" | "falhou";
export type AmbienteApple = { get(nome: string): string | undefined };
type Fetch = (url: string, init: RequestInit) => Promise<Response>;

function b64url(bytes: Uint8Array | string): string {
  const b = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Lê a chave privada do .p8 (PEM PKCS#8; aceita as quebras de linha escritas como `\n`). */
async function chaveDe(pem: string): Promise<CryptoKey> {
  const corpo = pem.replace(/\\n/g, "\n").replace(/-----[A-Z ]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(corpo), (c) => c.charCodeAt(0));
  return await crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
}

/** O "client secret" que a Apple pede: um JWT ES256 assinado com a chave da equipa, válido 5 minutos. */
export async function segredoCliente(
  c: { equipa: string; chaveId: string; chavePrivada: string; clienteId: string },
  agoraS: number,
): Promise<string> {
  const cabecalho = b64url(JSON.stringify({ alg: "ES256", kid: c.chaveId, typ: "JWT" }));
  const corpo = b64url(JSON.stringify({ iss: c.equipa, iat: agoraS, exp: agoraS + 300, aud: APPLE, sub: c.clienteId }));
  const dados = new TextEncoder().encode(`${cabecalho}.${corpo}`);
  const assinatura = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, await chaveDe(c.chavePrivada), dados);
  return `${cabecalho}.${corpo}.${b64url(new Uint8Array(assinatura))}`;
}

function formulario(campos: Record<string, string>): RequestInit {
  return {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(campos).toString(),
    signal: AbortSignal.timeout(ESPERA_MS),
  };
}

/**
 * Revoga a ligação da conta Apple a esta app. Melhor esforço: nunca lança, e quem chama apaga a conta
 * de qualquer maneira. Sem código (a conta não entrou com a Apple, ou a pessoa fechou a folha) ou sem
 * as variáveis configuradas não faz nada e diz porquê no registo. Nunca regista o código nem os tokens.
 */
export async function revogarApple(
  codigo: unknown,
  o: { env?: AmbienteApple; fetch?: Fetch; agora?: () => number; registo?: Pick<Console, "log" | "error"> } = {},
): Promise<ResultadoApple> {
  const env = o.env ?? Deno.env;
  const pedir = o.fetch ?? ((u: string, i: RequestInit) => fetch(u, i));
  const registo = o.registo ?? console;
  if (typeof codigo !== "string" || codigo.trim() === "" || codigo.length > 2048) return "sem_codigo";

  const equipa = env.get("APPLE_TEAM_ID") ?? "";
  const chaveId = env.get("APPLE_KEY_ID") ?? "";
  const chavePrivada = env.get("APPLE_PRIVATE_KEY") ?? "";
  const clienteId = env.get("APPLE_CLIENT_ID") ?? "";
  if (!equipa || !chaveId || !chavePrivada || !clienteId) {
    registo.log("apple: revogação saltada (faltam APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY ou APPLE_CLIENT_ID)");
    return "sem_configuracao";
  }

  try {
    const agoraS = Math.floor((o.agora ?? Date.now)() / 1000);
    const segredo = await segredoCliente({ equipa, chaveId, chavePrivada, clienteId }, agoraS);

    const r1 = await pedir(`${APPLE}/auth/token`, formulario({
      client_id: clienteId, client_secret: segredo, code: codigo.trim(), grant_type: "authorization_code",
    }));
    if (!r1.ok) {
      registo.error("apple: a troca do código falhou", r1.status);
      return "falhou";
    }
    const t = (await r1.json()) as { refresh_token?: unknown; access_token?: unknown };
    const [token, tipo] = typeof t.refresh_token === "string" && t.refresh_token
      ? [t.refresh_token, "refresh_token"]
      : typeof t.access_token === "string" && t.access_token
      ? [t.access_token, "access_token"]
      : ["", ""];
    if (!token) {
      registo.error("apple: a troca do código não devolveu nenhum token");
      return "falhou";
    }

    const r2 = await pedir(`${APPLE}/auth/revoke`, formulario({
      client_id: clienteId, client_secret: segredo, token, token_type_hint: tipo,
    }));
    if (!r2.ok) {
      registo.error("apple: a revogação falhou", r2.status);
      return "falhou";
    }
    registo.log("apple: ligação revogada");
    return "revogado";
  } catch (e) {
    registo.error("apple: a revogação falhou", e instanceof Error ? e.name : "erro");
    return "falhou";
  }
}

/** Lê `apple_codigo` do corpo do pedido (JSON). Um corpo vazio ou estranho dá null. */
export async function codigoAppleDe(req: Request): Promise<string | null> {
  try {
    const corpo = (await req.json()) as { apple_codigo?: unknown } | null;
    return corpo && typeof corpo.apple_codigo === "string" && corpo.apple_codigo ? corpo.apple_codigo : null;
  } catch {
    return null;
  }
}
