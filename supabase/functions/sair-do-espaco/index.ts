import { clienteServico, json, sairDe, utilizador } from "../_shared/cliente.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  const sb = clienteServico();
  const user = await utilizador(sb, req);
  if (!user) return json({ erro: "sem_sessao" }, 401);
  try {
    const { data, error } = await sb.from("membros").select("espaco_id")
      .eq("user_id", user.id).eq("estado", "ativo").maybeSingle();
    if (error) throw error;
    if (!data) return json({ erro: "sem_espaco" }, 409);
    await sairDe(sb, data.espaco_id, user.id);
    return json({ ok: true });
  } catch (e) {
    console.error("sair-do-espaco", e);
    return json({ erro: "falhou" }, 500);
  }
});
