// Limpeza diária: fotos órfãs, espaços sem ninguém e avisos antigos (chamada pelo pg_cron, com o segredo do cron; ver _shared/cron.ts).
import { clienteServico, json } from "../_shared/cliente.ts";
import { autorizadoCron } from "../_shared/cron.ts";
import { limparTudo } from "../_shared/limpeza.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  if (!(await autorizadoCron(req))) return json({ erro: "sem_permissao" }, 401);
  try {
    const { erroFotos, ...r } = await limparTudo(clienteServico());
    if (erroFotos) {
      // A base de dados foi limpa na mesma; as fotos que falharam ficam para a corrida seguinte.
      console.error("limpar-fotos: fotos por apagar", erroFotos);
      return json({ erro: "fotos", ...r }, 500);
    }
    return json({ ok: true, ...r });
  } catch (e) {
    console.error("limpar-fotos", e);
    return json({ erro: "falhou" }, 500);
  }
});
