import { clienteServico, json, sairDe, utilizador } from "../_shared/cliente.ts";
import { codigoAppleDe, revogarApple } from "../_shared/apple.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const sb = clienteServico();
  const user = await utilizador(sb, req);
  if (!user) return json({ error: "no_session" }, 401);
  // Código de autorização da Apple, pedido pela app mesmo antes de apagar (só no iPhone, em contas que entraram com a Apple).
  const codigoApple = await codigoAppleDe(req);
  try {
    const { data, error } = await sb.from("members").select("space_id")
      .eq("user_id", user.id).in("status", ["active", "archived"]);
    if (error) throw error;
    // Primeiro sair de cada espaço (fecha-o), só depois apagar a conta.
    for (const m of data ?? []) await sairDe(sb, m.space_id, user.id);
    const { error: e2 } = await sb.auth.admin.deleteUser(user.id);
    if (e2) throw e2;
  } catch (e) {
    console.error("delete-account", e);
    return json({ error: "failed" }, 500);
  }
  // Com a conta apagada, revogar o "Sign in with Apple". Melhor esforço: nunca lança nem muda a
  // resposta (a conta já foi apagada); o que acontecer fica no registo.
  const apple = await revogarApple(codigoApple);
  return json({ ok: true, apple });
});
