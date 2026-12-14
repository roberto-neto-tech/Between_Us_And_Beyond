import { clienteServico, json, sairDe, utilizador } from "../_shared/cliente.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const sb = clienteServico();
  const user = await utilizador(sb, req);
  if (!user) return json({ error: "no_session" }, 401);
  try {
    const { data, error } = await sb.from("members").select("space_id")
      .eq("user_id", user.id).eq("status", "active").maybeSingle();
    if (error) throw error;
    if (!data) return json({ error: "no_space" }, 409);
    await sairDe(sb, data.space_id, user.id);
    return json({ ok: true });
  } catch (e) {
    console.error("leave-space", e);
    return json({ error: "failed" }, 500);
  }
});
