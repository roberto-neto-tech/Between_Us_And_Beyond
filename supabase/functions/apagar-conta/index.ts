import { clienteServico, json, sairDe, utilizador } from "../_shared/cliente.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  const sb = clienteServico();
  const user = await utilizador(sb, req);
  if (!user) return json({ erro: "sem_sessao" }, 401);
  try {
    const { data, error } = await sb.from("membros").select("espaco_id")
      .eq("user_id", user.id).in("estado", ["ativo", "arquivado"]);
    if (error) throw error;
    // Primeiro sair de cada espaço (fecha-o), só depois apagar a conta.
    for (const m of data ?? []) await sairDe(sb, m.espaco_id, user.id);
    const { error: e2 } = await sb.auth.admin.deleteUser(user.id);
    if (e2) throw e2;
    return json({ ok: true });
  } catch (e) {
    console.error("apagar-conta", e);
    return json({ erro: "falhou" }, 500);
  }
});
