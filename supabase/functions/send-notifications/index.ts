// Envia os avisos por enviar (chamada pelo pg_cron a cada minuto, com o segredo do cron; ver _shared/cron.ts).
import { mensagemPush, type TipoAviso } from "../_shared/textos.ts";
import { decidir, type Resultado } from "../_shared/decisao.ts";
import { clienteServico, json } from "../_shared/cliente.ts";
import { autorizadoCron } from "../_shared/cron.ts";

const EXPO = "https://exp.host/--/api/v2/push/send";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!(await autorizadoCron(req))) return json({ error: "unauthorized" }, 401);

  const sb = clienteServico();
  try {
    const p_now = new Date().toISOString();
    const { error: eL } = await sb.rpc("create_reminders", { p_now });
    if (eL) throw eL;
    // se os avisos das cápsulas falharem, os do diário e das perguntas seguem na mesma
    const { error: eC } = await sb.rpc("create_capsule_notices", { p_now });
    if (eC) console.error("create_capsule_notices", eC);

    const { data: avisos, error } = await sb.from("notifications")
      .select("id, recipient_id, kind, data, attempts")
      .is("sent_at", null).is("error", null)
      .order("created_at").limit(100);
    if (error) throw error;
    if (!avisos?.length) return json({ ok: true, sent: 0 });

    const { data: disp, error: eD } = await sb.from("devices")
      .select("token, user_id").in("user_id", [...new Set(avisos.map((a) => a.recipient_id))]);
    if (eD) throw eD;

    const agora = () => new Date().toISOString();
    type Msg = { aviso: number; token: string; corpo: Record<string, unknown> };
    const mensagens: Msg[] = [];
    const semDispositivo: number[] = [];
    for (const a of avisos) {
      const tokens = (disp ?? []).filter((d) => d.user_id === a.recipient_id).map((d) => d.token);
      if (!tokens.length) { semDispositivo.push(a.id); continue; }
      const dados = (a.data ?? {}) as Record<string, unknown>;
      for (const to of tokens) {
        mensagens.push({ aviso: a.id, token: to, corpo: mensagemPush(to, a.kind as TipoAviso, dados) });
      }
    }

    if (semDispositivo.length) {
      await sb.from("notifications").update({ sent_at: agora(), error: "no_device" }).in("id", semDispositivo);
    }

    // Resultados por aviso; o Expo aceita no máximo 100 mensagens por pedido.
    const porAviso = new Map<number, Resultado[]>();
    const falhaPedido = new Map<number, string>();
    const invalidos: string[] = [];
    for (let i = 0; i < mensagens.length; i += 100) {
      const lote = mensagens.slice(i, i + 100);
      let erroPedido: string | null = null;
      let bilhetes: Array<{ status: string; details?: { error?: string } }> = [];
      try {
        const r = await fetch(EXPO, {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify(lote.map((m) => m.corpo)),
        });
        if (!r.ok) erroPedido = `expo_${r.status}`;
        else bilhetes = (await r.json()).data ?? [];
      } catch (_e) {
        erroPedido = "expo_network";
      }
      lote.forEach((m, j) => {
        if (erroPedido) { falhaPedido.set(m.aviso, erroPedido); return; }
        const b = bilhetes[j];
        const lista = porAviso.get(m.aviso) ?? [];
        if (b?.status === "ok") lista.push({ ok: true });
        else {
          const codigo = b?.details?.error ?? "unknown";
          if (codigo === "DeviceNotRegistered") invalidos.push(m.token);
          lista.push({ ok: false, erro: codigo });
        }
        porAviso.set(m.aviso, lista);
      });
    }

    if (invalidos.length) await sb.from("devices").delete().in("token", invalidos);

    let enviados = 0;
    for (const a of avisos) {
      if (semDispositivo.includes(a.id)) continue;
      const d = decidir(a.attempts, porAviso.get(a.id) ?? [], falhaPedido.get(a.id) ?? null);
      if (d.acao === "marcarEnviado") {
        await sb.from("notifications").update({ sent_at: agora() }).eq("id", a.id);
        enviados++;
      } else if (d.acao === "desistir") {
        await sb.from("notifications").update({ sent_at: agora(), error: d.erro, attempts: a.attempts + 1 }).eq("id", a.id);
      } else {
        await sb.from("notifications").update({ attempts: a.attempts + 1 }).eq("id", a.id);
      }
    }
    return json({ ok: true, sent: enviados });
  } catch (e) {
    console.error("send-notifications", e);
    return json({ error: "failed" }, 500);
  }
});
