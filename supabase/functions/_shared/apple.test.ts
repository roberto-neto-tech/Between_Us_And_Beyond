import { assert, assertEquals } from "jsr:@std/assert@1";
import { codigoAppleDe, revogarApple, segredoCliente } from "./apple.ts";

/** Um par de chaves P-256 só para o teste, com a privada em PEM como num ficheiro .p8. */
async function chaves(): Promise<{ pem: string; publica: CryptoKey }> {
  const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const der = new Uint8Array(await crypto.subtle.exportKey("pkcs8", par.privateKey));
  const b64 = btoa(String.fromCharCode(...der));
  const pem = `-----BEGIN PRIVATE KEY-----\n${b64.match(/.{1,64}/g)!.join("\n")}\n-----END PRIVATE KEY-----`;
  return { pem, publica: par.publicKey };
}
const deB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const env = (v: Record<string, string>) => ({ get: (n: string) => v[n] });
const calado = () => {
  const linhas: string[] = [];
  const junta = (...a: unknown[]) => { linhas.push(a.map(String).join(" ")); };
  return { registo: { log: junta, error: junta }, linhas };
};
const AGORA = () => 1_800_000_000_000;

type Pedido = { url: string; campos: Record<string, string>; tipo: string | null };
/** fetch falso: guarda os pedidos e responde pelo caminho. */
function falso(respostas: Record<string, () => Response | Promise<Response>>) {
  const pedidos: Pedido[] = [];
  const f = (url: string, init: RequestInit) => {
    pedidos.push({
      url,
      campos: Object.fromEntries(new URLSearchParams(String(init.body))),
      tipo: new Headers(init.headers).get("content-type"),
    });
    const r = respostas[new URL(url).pathname];
    if (!r) throw new Error("pedido inesperado: " + url);
    return Promise.resolve(r());
  };
  return { f, pedidos };
}
const ok = (corpo: unknown) => () => new Response(JSON.stringify(corpo), { status: 200 });

async function configurado() {
  const { pem, publica } = await chaves();
  const e = env({ APPLE_TEAM_ID: "EQUIPA1234", APPLE_KEY_ID: "CHAVE56789", APPLE_PRIVATE_KEY: pem, APPLE_CLIENT_ID: "com.betweenusandbeyond.app" });
  return { e, publica };
}

Deno.test("segredo do cliente: JWT ES256 com os campos que a Apple pede e assinatura válida", async () => {
  const { pem, publica } = await chaves();
  const jwt = await segredoCliente({ equipa: "EQUIPA1234", chaveId: "CHAVE56789", chavePrivada: pem, clienteId: "com.exemplo.app" }, 1_800_000_000);
  const [c, p, a] = jwt.split(".");
  assertEquals(JSON.parse(new TextDecoder().decode(deB64url(c))), { alg: "ES256", kid: "CHAVE56789", typ: "JWT" });
  assertEquals(JSON.parse(new TextDecoder().decode(deB64url(p))), {
    iss: "EQUIPA1234", iat: 1_800_000_000, exp: 1_800_000_300, aud: "https://appleid.apple.com", sub: "com.exemplo.app",
  });
  assert(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, publica, deB64url(a), new TextEncoder().encode(`${c}.${p}`)));
});

Deno.test("segredo do cliente: aceita a chave com as quebras de linha escritas como \\n", async () => {
  const { pem, publica } = await chaves();
  const jwt = await segredoCliente({ equipa: "E", chaveId: "K", chavePrivada: pem.replace(/\n/g, "\\n"), clienteId: "c" }, 1);
  const [c, p, a] = jwt.split(".");
  assert(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, publica, deB64url(a), new TextEncoder().encode(`${c}.${p}`)));
});

Deno.test("revogar: troca o código por um token e revoga-o", async () => {
  const { e, publica } = await configurado();
  const { f, pedidos } = falso({ "/auth/token": ok({ access_token: "acesso-1", refresh_token: "renovar-1" }), "/auth/revoke": () => new Response(null, { status: 200 }) });
  const c = calado();
  assertEquals(await revogarApple(" codigo-da-apple ", { env: e, fetch: f, agora: AGORA, registo: c.registo }), "revogado");

  assertEquals(pedidos.map((p) => p.url), ["https://appleid.apple.com/auth/token", "https://appleid.apple.com/auth/revoke"]);
  assertEquals(pedidos.every((p) => p.tipo === "application/x-www-form-urlencoded"), true);
  const { client_secret: s1, ...troca } = pedidos[0].campos;
  assertEquals(troca, { client_id: "com.betweenusandbeyond.app", code: "codigo-da-apple", grant_type: "authorization_code" });
  const { client_secret: s2, ...revoga } = pedidos[1].campos;
  assertEquals(revoga, { client_id: "com.betweenusandbeyond.app", token: "renovar-1", token_type_hint: "refresh_token" });
  assertEquals(s1, s2);
  const [cab, corpo, ass] = s1.split(".");
  assert(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, publica, deB64url(ass), new TextEncoder().encode(`${cab}.${corpo}`)));
  assertEquals(JSON.parse(new TextDecoder().decode(deB64url(corpo))).iat, 1_800_000_000);
  // o registo nunca leva o código nem os tokens
  const tudo = c.linhas.join("\n");
  assertEquals(/codigo-da-apple|renovar-1|acesso-1/.test(tudo), false);
});

Deno.test("revogar: sem refresh_token usa o access_token", async () => {
  const { e } = await configurado();
  const { f, pedidos } = falso({ "/auth/token": ok({ access_token: "acesso-1" }), "/auth/revoke": () => new Response(null, { status: 200 }) });
  assertEquals(await revogarApple("codigo", { env: e, fetch: f, agora: AGORA, registo: calado().registo }), "revogado");
  assertEquals(pedidos[1].campos.token, "acesso-1");
  assertEquals(pedidos[1].campos.token_type_hint, "access_token");
});

Deno.test("revogar: sem código não chama a Apple", async () => {
  const { e } = await configurado();
  const { f, pedidos } = falso({});
  for (const codigo of [undefined, null, "", "   ", 42, { a: 1 }, "x".repeat(3000)]) {
    assertEquals(await revogarApple(codigo, { env: e, fetch: f, registo: calado().registo }), "sem_codigo");
  }
  assertEquals(pedidos.length, 0);
});

Deno.test("revogar: sem as variáveis configuradas salta e deixa uma linha no registo", async () => {
  const { e } = await configurado();
  const completo = { APPLE_TEAM_ID: e.get("APPLE_TEAM_ID")!, APPLE_KEY_ID: e.get("APPLE_KEY_ID")!, APPLE_PRIVATE_KEY: e.get("APPLE_PRIVATE_KEY")!, APPLE_CLIENT_ID: e.get("APPLE_CLIENT_ID")! };
  const { f, pedidos } = falso({});
  for (const falta of [...Object.keys(completo), "todas"]) {
    const v: Record<string, string> = falta === "todas" ? {} : { ...completo, [falta]: "" };
    const c = calado();
    assertEquals(await revogarApple("codigo", { env: env(v), fetch: f, registo: c.registo }), "sem_configuracao");
    assertEquals(c.linhas.length, 1);
    assert(c.linhas[0].includes("saltada"));
  }
  assertEquals(pedidos.length, 0);
});

Deno.test("revogar: qualquer falha dá 'falhou' sem lançar", async () => {
  const { e } = await configurado();
  const o = () => ({ env: e, agora: AGORA, registo: calado().registo });
  // a Apple recusa o código (já usado ou fora de prazo)
  let x = falso({ "/auth/token": () => new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 }) });
  assertEquals(await revogarApple("codigo", { ...o(), fetch: x.f }), "falhou");
  assertEquals(x.pedidos.length, 1);
  // resposta sem tokens
  x = falso({ "/auth/token": ok({}) });
  assertEquals(await revogarApple("codigo", { ...o(), fetch: x.f }), "falhou");
  // resposta que não é JSON
  x = falso({ "/auth/token": () => new Response("<html>", { status: 200 }) });
  assertEquals(await revogarApple("codigo", { ...o(), fetch: x.f }), "falhou");
  // a revogação falha
  x = falso({ "/auth/token": ok({ refresh_token: "r" }), "/auth/revoke": () => new Response(null, { status: 500 }) });
  assertEquals(await revogarApple("codigo", { ...o(), fetch: x.f }), "falhou");
  assertEquals(x.pedidos.length, 2);
  // sem rede
  assertEquals(await revogarApple("codigo", { ...o(), fetch: () => Promise.reject(new TypeError("rede")) }), "falhou");
  // chave privada estragada
  const estragada = env({ APPLE_TEAM_ID: "E", APPLE_KEY_ID: "K", APPLE_PRIVATE_KEY: "isto não é uma chave", APPLE_CLIENT_ID: "c" });
  x = falso({});
  assertEquals(await revogarApple("codigo", { env: estragada, fetch: x.f, registo: calado().registo }), "falhou");
  assertEquals(x.pedidos.length, 0);
});

Deno.test("codigoAppleDe: lê apple_codigo do corpo; corpo vazio ou estranho dá null", async () => {
  const pedido = (corpo?: string) => new Request("http://x/apagar-conta", { method: "POST", body: corpo });
  assertEquals(await codigoAppleDe(pedido(JSON.stringify({ apple_codigo: "abc" }))), "abc");
  assertEquals(await codigoAppleDe(pedido()), null);
  assertEquals(await codigoAppleDe(pedido("")), null);
  assertEquals(await codigoAppleDe(pedido("{}")), null);
  assertEquals(await codigoAppleDe(pedido("null")), null);
  assertEquals(await codigoAppleDe(pedido("não é json")), null);
  assertEquals(await codigoAppleDe(pedido(JSON.stringify({ apple_codigo: 5 }))), null);
  assertEquals(await codigoAppleDe(pedido(JSON.stringify({ apple_codigo: "" }))), null);
});
