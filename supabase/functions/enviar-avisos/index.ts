import { textoAviso, type TipoAviso } from "../_shared/textos.ts";
import { clienteServico, json, token } from "../_shared/cliente.ts";

const EXPO = "https://exp.host/--/api/v2/push/send";

function igual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  const chave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const t = token(req);
  if (!t || !igual(t, chave)) return json({ erro: "sem_permissao" }, 401);

  const sb = clienteServico();
  try {
    const { error: eL } = await sb.rpc("criar_lembretes", { p_agora: new Date().toISOString() });
    if (eL) throw eL;

    const { data: avisos, error } = await sb.from("avisos")
      .select("id, para, tipo, dados")
      .is("enviado_em", null).is("erro", null)
      .order("criado_em").limit(100);
    if (error) throw error;
    if (!avisos?.length) return json({ ok: true, enviados: 0 });

    const { data: disp, error: eD } = await sb.from("dispositivos")
      .select("token, user_id").in("user_id", [...new Set(avisos.map((a) => a.para))]);
    if (eD) throw eD;

    const agora = () => new Date().toISOString();
    const mensagens: Array<{ aviso: number; token: string; corpo: Record<string, unknown> }> = [];
    const semDispositivo: number[] = [];
    for (const a of avisos) {
      const tokens = (disp ?? []).filter((d) => d.user_id === a.para).map((d) => d.token);
      if (!tokens.length) { semDispositivo.push(a.id); continue; }
      const dados = (a.dados ?? {}) as Record<string, unknown>;
      const { title, body } = textoAviso(a.tipo as TipoAviso, dados);
      for (const to of tokens) {
        mensagens.push({
          aviso: a.id, token: to,
          corpo: { to, title, body, sound: "default", data: { tipo: a.tipo, dia: dados.dia ?? null } },
        });
      }
    }

    if (semDispositivo.length) {
      await sb.from("avisos").update({ enviado_em: agora(), erro: "sem_dispositivo" }).in("id", semDispositivo);
    }

    const falhados = new Set<number>();
    const invalidos: string[] = [];
    if (mensagens.length) {
      const r = await fetch(EXPO, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(mensagens.map((m) => m.corpo)),
      });
      if (!r.ok) throw new Error(`expo_${r.status}`);
      const { data: bilhetes } = await r.json() as { data: Array<{ status: string; details?: { error?: string } }> };
      mensagens.forEach((m, i) => {
        const b = bilhetes?.[i];
        if (b?.status === "error") {
          if (b.details?.error === "DeviceNotRegistered") invalidos.push(m.token);
          else falhados.add(m.aviso);
        }
      });
    }

    if (invalidos.length) await sb.from("dispositivos").delete().in("token", invalidos);
    const enviados = [...new Set(mensagens.map((m) => m.aviso))].filter((id) => !falhados.has(id));
    if (enviados.length) await sb.from("avisos").update({ enviado_em: agora() }).in("id", enviados);
    return json({ ok: true, enviados: enviados.length });
  } catch (e) {
    console.error("enviar-avisos", e);
    return json({ erro: "falhou" }, 500);
  }
});
