import type { DiaDiario, Espaco, Membro, Momento, Perfil, Tratamento } from './tipos';

// Linhas tal como o PostgREST as devolve (snake_case, nomes e valores em inglês: ver
// docs/base-de-dados-nomes.md). A app continua a usar os seus tipos em português (`tipos.ts`);
// a tradução dos nomes e dos valores guardados faz-se só aqui.
export type LinhaPerfil = {
  user_id: string;
  name: string;
  pronoun: string;
  timezone: string;
  reminder_enabled: boolean;
  reminder_time: string;
};
export type LinhaEspaco = {
  id: string;
  code: string;
  relationship_start: string | null;
  closed: boolean;
  plan: string;
  name: string | null;
  icon_emoji: string | null;
  icon_color: string | null;
  icon_photo: string | null;
  created_at?: string;
};
export type LinhaMembro = { user_id: string; status: string };
export type LinhaDia = {
  day: string;
  my_text: string | null;
  partner_wrote: boolean | null;
  partner_text: string | null;
  partner_deleted: boolean | null;
};
export type LinhaMomento = {
  id: string;
  author_id: string;
  title: string;
  day: string;
  category: string | null;
  location: string | null;
  text: string | null;
  photos: string[] | null;
  extra: Record<string, unknown> | null;
};

function inverter<K extends string, V extends string>(m: Record<K, V>): Record<V, K> {
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k])) as Record<V, K>;
}

// Valores guardados na base de dados (inglês) → valores da app (português).
const TRATAMENTO_DA_BD: Record<string, Tratamento> = { he: 'ele', she: 'ela', neutral: 'neutro' };
const TRATAMENTO_PARA_BD = inverter(TRATAMENTO_DA_BD);
const ESTADO_DA_BD: Record<string, Membro['estado']> = { active: 'ativo', archived: 'arquivado', left: 'saiu' };
const COR_DA_BD: Record<string, string> = {
  amber: 'ambar', coral: 'coral', pink: 'rosa', lilac: 'lilas', blue: 'azul', mint: 'menta', green: 'verde', grey: 'cinza',
};
const COR_PARA_BD = inverter(COR_DA_BD);

/** `profiles.pronoun` → tratamento da app; um valor desconhecido passa como está (como antes). */
export const tratamentoDaBd = (v: string): Tratamento => TRATAMENTO_DA_BD[v] ?? (v as Tratamento);
/** Tratamento da app → valor de `profiles.pronoun`. */
export const tratamentoParaBd = (v: string): string => TRATAMENTO_PARA_BD[v as Tratamento] ?? v;
/** `spaces.icon_color` → chave de cor da app (`CORES_ICONE`). */
export const corDaBd = (v: string | null): string | null => (v === null ? null : COR_DA_BD[v] ?? v);
/** Chave de cor da app → valor de `spaces.icon_color`. */
export const corParaBd = (v: string | null): string | null => (v === null ? null : COR_PARA_BD[v] ?? v);

export const perfilDe = (r: LinhaPerfil): Perfil => ({
  userId: r.user_id,
  nome: r.name,
  tratamento: tratamentoDaBd(r.pronoun),
  fuso: r.timezone,
  lembreteAtivo: r.reminder_enabled,
  // O Postgres devolve `time` como HH:MM:SS.
  lembreteHora: r.reminder_time.slice(0, 5),
});

export const espacoDe = (r: LinhaEspaco): Espaco => ({
  id: r.id,
  codigo: r.code,
  inicioRelacao: r.relationship_start,
  fechado: r.closed,
  plano: r.plan === 'paid' ? 'pago' : 'gratis',
  nome: r.name,
  iconeEmoji: r.icon_emoji,
  iconeCor: corDaBd(r.icon_color),
  iconeFoto: r.icon_photo,
  ...(r.created_at ? { criadoEm: r.created_at } : {}),
});

export const membroDe = (r: LinhaMembro): Membro => ({
  userId: r.user_id,
  estado: ESTADO_DA_BD[r.status] ?? (r.status as Membro['estado']),
});

export const diaDiarioDe = (r: LinhaDia): DiaDiario => ({
  dia: r.day,
  meuTexto: r.my_text,
  parEscreveu: !!r.partner_wrote,
  parTexto: r.partner_text,
  parApagado: !!r.partner_deleted,
});

export const momentoDe = (r: LinhaMomento): Momento => ({
  id: r.id,
  autorId: r.author_id,
  titulo: r.title,
  dia: r.day,
  categoria: r.category,
  local: r.location,
  texto: r.text,
  fotos: r.photos ?? [],
  extra: r.extra ?? {},
});

/** Campos de um momento prontos para insert/update. */
export const linhaDeMomento = (m: {
  titulo: string; dia: string; categoria: string | null; local: string | null;
  texto: string | null; fotos: string[]; extra: Record<string, unknown>;
}) => ({
  title: m.titulo,
  day: m.dia,
  category: m.categoria,
  location: m.local,
  text: m.texto,
  photos: m.fotos,
  extra: m.extra,
});

/** Campos de espaço (camelCase) → colunas atualizáveis; só inclui o que foi passado. */
export function colunasDeEspaco(
  c: Partial<Pick<Espaco, 'nome' | 'iconeEmoji' | 'iconeCor' | 'iconeFoto'>>,
): Record<string, string | null> {
  const mapa = { nome: 'name', iconeEmoji: 'icon_emoji', iconeCor: 'icon_color', iconeFoto: 'icon_photo' } as const;
  const out: Record<string, string | null> = {};
  for (const k of Object.keys(mapa) as (keyof typeof mapa)[]) {
    if (k in c) out[mapa[k]] = k === 'iconeCor' ? corParaBd(c[k] ?? null) : c[k] ?? null;
  }
  return out;
}
