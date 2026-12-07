import { assertEquals } from "jsr:@std/assert@1";
import { decidir } from "./decisao.ts";

Deno.test("um ok e um erro -> enviado", () =>
  assertEquals(decidir(0, [{ ok: false, erro: "X" }, { ok: true }]), { acao: "marcarEnviado" }));
Deno.test("tudo erro, tentativas 3 -> incrementar", () =>
  assertEquals(decidir(3, [{ ok: false, erro: "X" }]), { acao: "incrementar" }));
Deno.test("tudo erro, tentativas 4 -> desistir com o último erro", () =>
  assertEquals(decidir(4, [{ ok: false, erro: "A" }, { ok: false, erro: "B" }]), { acao: "desistir", erro: "B" }));
Deno.test("falha do pedido -> incrementar", () =>
  assertEquals(decidir(0, [], "expo_400"), { acao: "incrementar" }));
Deno.test("falha do pedido na última tentativa -> desistir", () =>
  assertEquals(decidir(4, [], "expo_400"), { acao: "desistir", erro: "expo_400" }));
Deno.test("falha do pedido ignora resultados", () =>
  assertEquals(decidir(0, [{ ok: true }], "expo_500"), { acao: "incrementar" }));
