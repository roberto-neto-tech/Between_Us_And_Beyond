import { assertEquals } from "jsr:@std/assert@1";
import { autorizadoCron, igual } from "./cron.ts";

const env = (v: Record<string, string>) => ({ get: (n: string) => v[n] });
const pedido = (h: Record<string, string>) => new Request("http://x/enviar-avisos", { method: "POST", headers: h });

Deno.test("igual: só textos iguais, de qualquer comprimento", async () => {
  assertEquals(await igual("abc", "abc"), true);
  assertEquals(await igual("abc", "abd"), false);
  assertEquals(await igual("abc", "abcd"), false);
  assertEquals(await igual("", ""), true);
});

Deno.test("cron: o segredo próprio no cabeçalho x-cron-segredo autoriza, sem JWT nenhum", async () => {
  const e = env({ CRON_SEGREDO: "s3gredo-do-cron", SUPABASE_SERVICE_ROLE_KEY: "sb_secret_nova" });
  assertEquals(await autorizadoCron(pedido({ "x-cron-segredo": "s3gredo-do-cron" }), e), true);
  assertEquals(await autorizadoCron(pedido({ "x-cron-segredo": "s3gredo-do-croN" }), e), false);
  assertEquals(await autorizadoCron(pedido({ "x-cron-segredo": "" }), e), false);
  assertEquals(await autorizadoCron(pedido({}), e), false);
  // o segredo não serve como Bearer, nem a chave como segredo
  assertEquals(await autorizadoCron(pedido({ authorization: "Bearer s3gredo-do-cron" }), e), false);
  assertEquals(await autorizadoCron(pedido({ "x-cron-segredo": "sb_secret_nova" }), e), false);
});

Deno.test("cron: a chave de serviço em Authorization continua a servir (chamar à mão)", async () => {
  const e = env({ CRON_SEGREDO: "s3gredo", SUPABASE_SERVICE_ROLE_KEY: "chave-servico" });
  assertEquals(await autorizadoCron(pedido({ authorization: "Bearer chave-servico" }), e), true);
  assertEquals(await autorizadoCron(pedido({ authorization: "bearer chave-servico" }), e), true);
  assertEquals(await autorizadoCron(pedido({ authorization: "Bearer outra" }), e), false);
  assertEquals(await autorizadoCron(pedido({ authorization: "chave-servico" }), e), false);
});

Deno.test("cron: variáveis vazias ou em falta nunca autorizam", async () => {
  assertEquals(await autorizadoCron(pedido({}), env({})), false);
  assertEquals(await autorizadoCron(pedido({ "x-cron-segredo": "" }), env({ CRON_SEGREDO: "" })), false);
  assertEquals(await autorizadoCron(pedido({ authorization: "Bearer " }), env({ SUPABASE_SERVICE_ROLE_KEY: "" })), false);
  // sem CRON_SEGREDO configurado, um cabeçalho qualquer não entra
  assertEquals(await autorizadoCron(pedido({ "x-cron-segredo": "undefined" }), env({ SUPABASE_SERVICE_ROLE_KEY: "k" })), false);
  // só com o segredo configurado (projeto sem chave antiga) funciona
  assertEquals(await autorizadoCron(pedido({ "x-cron-segredo": "s" }), env({ CRON_SEGREDO: "s" })), true);
});
