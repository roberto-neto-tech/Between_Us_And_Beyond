// Limpeza diária: fotos órfãs e, depois, o que já não é de ninguém na base de dados (usada por limpar-fotos). Sem dependências, para se testar com um cliente falso.

/** O mínimo do cliente Supabase (service_role) de que a limpeza precisa. */
export type ClienteLimpeza = {
  rpc(nome: string, args: { p_limite: number }): PromiseLike<{ data: unknown; error: unknown }>;
  storage: { from(balde: string): { remove(caminhos: string[]): PromiseLike<{ error: unknown }> } };
};

const POR_VOLTA = 1000;
const POR_LOTE = 100;
/** No máximo 20 000 ficheiros por corrida; o resto fica para o dia seguinte. */
const VOLTAS_MAX = 20;

/**
 * Apaga, pela API do Storage, as fotos que `fotos_orfas` lista (de quem saiu de um espaço, de contas
 * apagadas ou de espaços que já não existem). Pode correr as vezes que for preciso: sem órfãs não faz nada.
 * Devolve quantas apagou; se o Storage falhar, lança (a corrida seguinte recomeça).
 */
export async function limparFotosOrfas(sb: ClienteLimpeza): Promise<number> {
  const balde = sb.storage.from("fotos");
  let apagadas = 0;
  for (let volta = 0; volta < VOLTAS_MAX; volta++) {
    const { data, error } = await sb.rpc("fotos_orfas", { p_limite: POR_VOLTA });
    if (error) throw error;
    const nomes = (Array.isArray(data) ? data : []).filter((n): n is string => typeof n === "string" && n.length > 0);
    if (nomes.length === 0) break;
    for (let i = 0; i < nomes.length; i += POR_LOTE) {
      const lote = nomes.slice(i, i + POR_LOTE);
      const { error: e2 } = await balde.remove(lote);
      if (e2) throw e2;
      apagadas += lote.length;
    }
  }
  return apagadas;
}

/** O mínimo do cliente de que a limpeza da base de dados precisa. */
export type ClienteLimpezaBd = {
  rpc(nome: string): PromiseLike<{ data: unknown; error: unknown }>;
};

/**
 * Limpeza completa, por esta ordem: primeiro as fotos órfãs, só depois `limpeza_diaria` na base de dados
 * (espaços sem ninguém, com as marcas "Apagado" do diário, e avisos enviados há mais de 30 dias).
 * Se as fotos falharem, lança e a base de dados fica para a corrida seguinte.
 */
export async function limparTudo(sb: ClienteLimpeza & ClienteLimpezaBd): Promise<{ apagadas: number; espacos: number; avisos: number }> {
  const apagadas = await limparFotosOrfas(sb);
  const { data, error } = await (sb as ClienteLimpezaBd).rpc("limpeza_diaria");
  if (error) throw error;
  const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" ? v : 0);
  return { apagadas, espacos: n(d.espacos), avisos: n(d.avisos) };
}
