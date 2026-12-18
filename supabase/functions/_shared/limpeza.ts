// Limpeza diária: fotos órfãs e, depois, o que já não é de ninguém na base de dados (usada por cleanup-photos). Sem dependências, para se testar com um cliente falso.

/** O mínimo do cliente Supabase (service_role) de que a limpeza precisa. */
export type ClienteLimpeza = {
  rpc(nome: string, args: { p_limit: number }): PromiseLike<{ data: unknown; error: unknown }>;
  storage: { from(balde: string): { remove(caminhos: string[]): PromiseLike<{ error: unknown }> } };
};

const POR_VOLTA = 1000;
const POR_LOTE = 100;
/** No máximo 20 000 ficheiros por corrida; o resto fica para o dia seguinte. */
const VOLTAS_MAX = 20;

/**
 * Apaga, pela API do Storage, as fotos que `orphan_photos` lista (de quem saiu de um espaço, de contas
 * apagadas ou de espaços que já não existem). Pode correr as vezes que for preciso: sem órfãs não faz nada.
 * Nunca lança: devolve quantas apagou e o primeiro erro, se houve. Um lote que o Storage recuse é
 * repetido ficheiro a ficheiro, para um ficheiro preso não segurar os outros; os que falharem ficam de
 * fora nas voltas seguintes e a corrida do dia seguinte volta a tentar.
 */
export async function limparFotosOrfasComErro(sb: ClienteLimpeza): Promise<{ apagadas: number; erro: unknown }> {
  const balde = sb.storage.from("photos");
  const falhados = new Set<string>();
  let apagadas = 0;
  let erro: unknown = null;
  try {
    for (let volta = 0; volta < VOLTAS_MAX; volta++) {
      const { data, error } = await sb.rpc("orphan_photos", { p_limit: POR_VOLTA });
      if (error) return { apagadas, erro: erro ?? error };
      const nomes = (Array.isArray(data) ? data : [])
        .filter((n): n is string => typeof n === "string" && n.length > 0 && !falhados.has(n));
      if (nomes.length === 0) break;
      for (let i = 0; i < nomes.length; i += POR_LOTE) {
        const lote = nomes.slice(i, i + POR_LOTE);
        const { error: e2 } = await balde.remove(lote);
        if (!e2) { apagadas += lote.length; continue; }
        erro ??= e2;
        for (const nome of lote) {
          const { error: e3 } = await balde.remove([nome]);
          if (e3) falhados.add(nome);
          else apagadas++;
        }
      }
    }
  } catch (e) {
    erro ??= e;
  }
  return { apagadas, erro };
}

/** Como `limparFotosOrfasComErro`, mas lança o erro (depois de apagar o que deu para apagar). */
export async function limparFotosOrfas(sb: ClienteLimpeza): Promise<number> {
  const { apagadas, erro } = await limparFotosOrfasComErro(sb);
  if (erro) throw erro;
  return apagadas;
}

/** O mínimo do cliente de que a limpeza da base de dados precisa. */
export type ClienteLimpezaBd = {
  rpc(nome: string): PromiseLike<{ data: unknown; error: unknown }>;
};

/**
 * Limpeza completa, por esta ordem: primeiro as fotos órfãs, depois `daily_cleanup` na base de dados
 * (espaços sem ninguém, com as marcas "Apagado" do diário, e avisos enviados há mais de 30 dias).
 * A base de dados é limpa mesmo que as fotos falhem (um ficheiro que o Storage recuse sempre não pode
 * adiar para sempre o que a política promete): o erro das fotos vem à parte, em `erroFotos`.
 * Se a base de dados falhar, lança.
 */
export async function limparTudo(
  sb: ClienteLimpeza & ClienteLimpezaBd,
): Promise<{ apagadas: number; espacos: number; avisos: number; erroFotos: unknown }> {
  const { apagadas, erro: erroFotos } = await limparFotosOrfasComErro(sb);
  const { data, error } = await (sb as ClienteLimpezaBd).rpc("daily_cleanup");
  if (error) throw error;
  const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" ? v : 0);
  return { apagadas, espacos: n(d.spaces), avisos: n(d.notifications), erroFotos };
}
