// Sair de um espaço (usado por leave-space e delete-account). Sem dependências, para se testar com um cliente falso.

type Erro = { error: unknown };
/** O mínimo do cliente Supabase (service_role) de que a saída precisa. */
export type ClienteSaida = {
  rpc(nome: string, args: Record<string, string>): PromiseLike<Erro>;
  storage: {
    from(balde: string): {
      list(prefixo: string, opcoes: { limit: number }): PromiseLike<{ data: { id: string | null; name: string }[] | null; error: unknown }>;
      remove(caminhos: string[]): PromiseLike<Erro>;
    };
  };
};

// Apaga tudo em photos/{espaco}/{user}/ (paginado, lotes de 100).
export async function apagarFotos(sb: ClienteSaida, espaco: string, user: string): Promise<void> {
  const prefixo = `${espaco}/${user}`;
  const balde = sb.storage.from("photos");
  for (;;) {
    const { data, error } = await balde.list(prefixo, { limit: 1000 });
    if (error) throw error;
    const ficheiros = (data ?? []).filter((o) => o.id !== null).map((o) => `${prefixo}/${o.name}`);
    if (ficheiros.length === 0) return;
    for (let i = 0; i < ficheiros.length; i += 100) {
      const { error: e2 } = await balde.remove(ficheiros.slice(i, i + 100));
      if (e2) throw e2;
    }
  }
}

/**
 * Sai de um espaço. Primeiro a base de dados (tudo ou nada): se falhar, nada mudou e pode repetir-se.
 * Só depois as fotos, em melhor esforço: se falhar fica registado e a saída conta como feita.
 * Os ficheiros que ficarem deixam de ser legíveis pelo par (regra `photos_read`: o dono já não é membro)
 * e a limpeza diária (`cleanup-photos`) apaga-os.
 */
export async function sairDe(sb: ClienteSaida, espaco: string, user: string, registo: Pick<Console, "error"> = console): Promise<void> {
  const { error } = await sb.rpc("leave_space_db", { p_user: user, p_space: espaco });
  if (error) throw error;
  try {
    await apagarFotos(sb, espaco, user);
  } catch (e) {
    registo.error("sairDe: fotos por apagar", espaco, user, e);
  }
}
