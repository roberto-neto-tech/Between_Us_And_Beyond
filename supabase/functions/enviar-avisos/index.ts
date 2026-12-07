import { textoAviso, type TipoAviso } from "../_shared/textos.ts";
import { decidir, type Resultado } from "../_shared/decisao.ts";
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
      .select("id, para, tipo, dados, tentativas")
      .is("enviado_em", null).is("erro", null)
      .order("criado_em").limit(100);
    if (error) throw error;
    if (!avisos?.length) return json({ ok: true, enviados: 0 });

    const { data: disp, error: eD } = await sb.from("dispositivos")
      .select("token, user_id").in("user_id", [...new Set(avisos.map((a) => a.para))]);
    if (eD) throw eD;

    const agora = () => new Date().toISOString();
    type Msg = { aviso: number; token: string; corpo: Record<string, unknown> };
    const mensagens: Msg[] = [];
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
        erroPedido = "expo_rede";
      }
      lote.forEach((m, j) => {
        if (erroPedido) { falhaPedido.set(m.aviso, erroPedido); return; }
        const b = bilhetes[j];
        const lista = porAviso.get(m.aviso) ?? [];
        if (b?.status === "ok") lista.push({ ok: true });
        else {
          const codigo = b?.details?.error ?? "desconhecido";
          if (codigo === "DeviceNotRegistered") invalidos.push(m.token);
          lista.push({ ok: false, erro: codigo });
        }
        porAviso.set(m.aviso, lista);
      });
    }

    if (invalidos.length) await sb.from("dispositivos").delete().in("token", invalidos);

    let enviados = 0;
    for (const a of avisos) {
      if (semDispositivo.includes(a.id)) continue;
      const d = decidir(a.tentativas, porAviso.get(a.id) ?? [], falhaPedido.get(a.id) ?? null);
      if (d.acao === "marcarEnviado") {
        await sb.from("avisos").update({ enviado_em: agora() }).eq("id", a.id);
        enviados++;
      } else if (d.acao === "desistir") {
        await sb.from("avisos").update({ enviado_em: agora(), erro: d.erro, tentativas: a.tentativas + 1 }).eq("id", a.id);
      } else {
        await sb.from("avisos").update({ tentativas: a.tentativas + 1 }).eq("id", a.id);
      }
    }
    return json({ ok: true, enviados });
  } catch (e) {
    console.error("enviar-avisos", e);
    return json({ erro: "falhou" }, 500);
  }
});
