// Limpeza diária: fotos órfãs, espaços sem ninguém e avisos antigos (chamada pelo pg_cron, com o segredo do cron; ver _shared/cron.ts).
import { clienteServico, json } from "../_shared/cliente.ts";
import { autorizadoCron } from "../_shared/cron.ts";
import { limparTudo } from "../_shared/limpeza.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!(await autorizadoCron(req))) return json({ error: "unauthorized" }, 401);
  try {
    const { erroFotos, apagadas, espacos, avisos } = await limparTudo(clienteServico());
    const r = { deleted: apagadas, spaces: espacos, notifications: avisos };
    if (erroFotos) {
      // A base de dados foi limpa na mesma; as fotos que falharam ficam para a corrida seguinte.
      console.error("cleanup-photos: fotos por apagar", erroFotos);
      return json({ error: "photos", ...r }, 500);
    }
    return json({ ok: true, ...r });
  } catch (e) {
    console.error("cleanup-photos", e);
    return json({ error: "failed" }, 500);
  }
});
