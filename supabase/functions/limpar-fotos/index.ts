// Limpeza diária: fotos órfãs, espaços sem ninguém e avisos antigos (chamada pelo pg_cron, só com a chave de serviço).
import { clienteServico, json, token } from "../_shared/cliente.ts";
import { limparTudo } from "../_shared/limpeza.ts";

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
  try {
    return json({ ok: true, ...(await limparTudo(clienteServico())) });
  } catch (e) {
    console.error("limpar-fotos", e);
    return json({ erro: "falhou" }, 500);
  }
});
