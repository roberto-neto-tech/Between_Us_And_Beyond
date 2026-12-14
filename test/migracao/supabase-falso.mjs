// Cliente Supabase falso, em memória, só com o que a migração usa. Não fala com a rede.
// Imita o que interessa para os testes: upsert pelas colunas de conflito e upload com `upsert`.

export const ROBERTO = "11111111-1111-4111-8111-111111111111";
export const MARINA = "22222222-2222-4222-8222-222222222222";
export const ESPACO = "99999999-9999-4999-8999-999999999999";

export function criarFalso({
  utilizadores = [
    { id: ROBERTO, email: "roberto@exemplo.test" },
    { id: MARINA, email: "Marina@Exemplo.test" },
  ],
  membros = [
    { space_id: ESPACO, user_id: ROBERTO, status: "active" },
    { space_id: ESPACO, user_id: MARINA, status: "active" },
  ],
  espacos = [{ id: ESPACO, closed: false }],
  diario = [],
  momentos = [],
  falhas = {},
} = {}) {
  // pelas chaves que a migração passa a `from()`: os nomes das tabelas da app nova
  const tabelas = { members: membros, spaces: espacos, diary_entries: diario, moments: momentos };
  const ficheiros = new Map(); // caminho -> { bytes, contentType }
  const chamadas = { upsert: [], upload: [], listUsers: 0 };

  function consulta(nome) {
    const filtros = [];
    let intervalo = null;
    let unico = false;
    const q = {
      select() { return q; },
      eq(col, v) { filtros.push((r) => r[col] === v); return q; },
      in(col, vs) { filtros.push((r) => vs.includes(r[col])); return q; },
      not(col, op, v) { if (op === "is" && v === null) filtros.push((r) => r[col] != null); return q; },
      order() { return q; },
      range(a, b) { intervalo = [a, b]; return q; },
      maybeSingle() { unico = true; return q; },
      then(ok, ko) {
        let linhas = tabelas[nome].filter((r) => filtros.every((f) => f(r))).map((r) => structuredClone(r));
        if (intervalo) linhas = linhas.slice(intervalo[0], intervalo[1] + 1);
        return Promise.resolve({ data: unico ? linhas[0] ?? null : linhas, error: null }).then(ok, ko);
      },
      upsert(linhas, { onConflict, ignoreDuplicates = false }) {
        chamadas.upsert.push({ tabela: nome, linhas: structuredClone(linhas), onConflict, ignoreDuplicates });
        const erro = falhas.upsert?.(nome, linhas);
        if (erro) return Promise.resolve({ data: null, error: { message: erro } });
        const chaves = onConflict.split(",");
        for (const l of linhas) {
          const antiga = tabelas[nome].find((r) => chaves.every((c) => r[c] === l[c]));
          if (antiga) { if (!ignoreDuplicates) Object.assign(antiga, structuredClone(l)); }
          else tabelas[nome].push({ deleted: false, ...structuredClone(l) });
        }
        return Promise.resolve({ data: null, error: null });
      },
    };
    return q;
  }

  return {
    tabelas, ficheiros, chamadas,
    from: consulta,
    auth: { admin: { async listUsers({ page = 1, perPage = 50 } = {}) {
      chamadas.listUsers++;
      const users = utilizadores.slice((page - 1) * perPage, page * perPage);
      return { data: { users }, error: null };
    } } },
    storage: { from(bucket) { return {
      async upload(caminho, bytes, opcoes = {}) {
        chamadas.upload.push({ bucket, caminho, opcoes, tabelaMomentos: tabelas.moments.length });
        const erro = falhas.upload?.(caminho);
        if (erro) return { data: null, error: { message: erro } };
        if (ficheiros.has(caminho) && !opcoes.upsert) return { data: null, error: { message: "The resource already exists" } };
        ficheiros.set(caminho, { bytes, contentType: opcoes.contentType });
        return { data: { path: caminho }, error: null };
      },
    }; } },
  };
}
