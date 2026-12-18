import type { Baralho, Capsula, CategoriaObjetivo, Contagem, DiaDiario, Espaco, Membro, Momento, NovaContagem, NovoObjetivo, Objetivo, Perfil, Pergunta, RespostaPergunta, ResumoNos, Tratamento } from './tipos';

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
  body: string | null;
  photos: string[] | null;
  extra: Record<string, unknown> | null;
};
export type LinhaPergunta = {
  id: string;
  deck: string;
  body: string;
  position: number;
  publish_on: string | null;
  active: boolean;
  space_id: string | null;
  author_id: string | null;
  created_at: string;
};
/** Linha de `question_answers_list`. */
export type LinhaResposta = {
  question_id: string;
  deck: string;
  question_body: string;
  question_active: boolean;
  my_answer: string | null;
  my_updated_at: string | null;
  partner_answered: boolean | null;
  partner_answer: string | null;
  partner_updated_at: string | null;
};
/** Linha de `nos_summary`. */
export type LinhaResumoNos = { questions_waiting: number; goals_done: number; goals_total: number; capsules_to_open: number };

export type LinhaObjetivo = {
  id: string;
  author_id: string;
  title: string;
  category: string;
  note: string | null;
  target_date: string | null;
  done_at: string | null;
  done_by: string | null;
  created_at: string;
};
export type LinhaContagem = {
  id: string;
  author_id: string;
  title: string;
  day: string;
  emoji: string | null;
  yearly: boolean;
};
/** Linha de `capsules_list` e de `open_capsule`. */
export type LinhaCapsula = {
  id: string;
  author_id: string;
  recipient_id: string | null;
  title: string;
  body: string | null;
  open_on: string;
  opened_at: string | null;
  created_at: string;
  ready: boolean | null;
  editable: boolean | null;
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
const BARALHO_DA_BD: Record<string, Baralho> = {
  fun: 'divertidas', romantic: 'romanticas', deep: 'profundas', future: 'futuro', travel: 'viagens',
  proust: 'proust', daily: 'hoje', custom: 'nossas',
};
const BARALHO_PARA_BD = inverter(BARALHO_DA_BD);
const CATEGORIA_DA_BD: Record<string, CategoriaObjetivo> = {
  travel: 'viagem', milestones: 'marcos', dates: 'encontros', home: 'casa', other: 'outros',
};
const CATEGORIA_PARA_BD = inverter(CATEGORIA_DA_BD);

/** `profiles.pronoun` → tratamento da app; um valor desconhecido passa como está (como antes). */
export const tratamentoDaBd = (v: string): Tratamento => TRATAMENTO_DA_BD[v] ?? (v as Tratamento);
/** Tratamento da app → valor de `profiles.pronoun`. */
export const tratamentoParaBd = (v: string): string => TRATAMENTO_PARA_BD[v as Tratamento] ?? v;
/** `spaces.icon_color` → chave de cor da app (`CORES_ICONE`). */
export const corDaBd = (v: string | null): string | null => (v === null ? null : COR_DA_BD[v] ?? v);
/** Chave de cor da app → valor de `spaces.icon_color`. */
export const corParaBd = (v: string | null): string | null => (v === null ? null : COR_PARA_BD[v] ?? v);
/** `questions.deck` → baralho da app; um valor desconhecido passa como está. */
export const baralhoDaBd = (v: string): Baralho => BARALHO_DA_BD[v] ?? (v as Baralho);
/** Baralho da app → valor de `questions.deck`. */
export const baralhoParaBd = (v: string): string => BARALHO_PARA_BD[v as Baralho] ?? v;
/** `goals.category` → categoria da app; um valor que a app não conheça fica em "outros". */
export const categoriaDaBd = (v: string): CategoriaObjetivo => CATEGORIA_DA_BD[v] ?? 'outros';
/** Categoria da app → valor de `goals.category`. */
export const categoriaParaBd = (v: string): string => CATEGORIA_PARA_BD[v as CategoriaObjetivo] ?? v;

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
  texto: r.body,
  fotos: r.photos ?? [],
  extra: r.extra ?? {},
});

export const perguntaDe = (r: LinhaPergunta): Pergunta => ({
  id: r.id,
  baralho: baralhoDaBd(r.deck),
  texto: r.body,
  posicao: r.position,
  publicarEm: r.publish_on,
  autorId: r.author_id,
  criadaEm: r.created_at,
});

export const respostaDe = (r: LinhaResposta): RespostaPergunta => ({
  perguntaId: r.question_id,
  baralho: baralhoDaBd(r.deck),
  pergunta: r.question_body,
  ativa: r.question_active,
  minha: r.my_answer,
  minhaEm: r.my_updated_at,
  parRespondeu: !!r.partner_answered,
  parResposta: r.partner_answer,
  parEm: r.partner_updated_at,
});

/** `nos_summary` devolve sempre uma linha; se não vier nenhuma, fica tudo a zero. */
export const resumoNosDe = (r: LinhaResumoNos | undefined): ResumoNos => ({
  perguntasPorResponder: r?.questions_waiting ?? 0,
  objetivosCumpridos: r?.goals_done ?? 0,
  objetivosTotal: r?.goals_total ?? 0,
  capsulasParaAbrir: r?.capsules_to_open ?? 0,
});

export const objetivoDe = (r: LinhaObjetivo): Objetivo => ({
  id: r.id,
  autorId: r.author_id,
  titulo: r.title,
  categoria: categoriaDaBd(r.category),
  nota: r.note,
  dataAlvo: r.target_date,
  cumpridoEm: r.done_at,
  cumpridoPor: r.done_by,
  criadoEm: r.created_at,
});

export const contagemDe = (r: LinhaContagem): Contagem => ({
  id: r.id,
  autorId: r.author_id,
  titulo: r.title,
  dia: r.day,
  emoji: r.emoji,
  anual: r.yearly,
});

export const capsulaDe = (r: LinhaCapsula): Capsula => ({
  id: r.id,
  autorId: r.author_id,
  destinatarioId: r.recipient_id,
  titulo: r.title,
  texto: r.body,
  abreEm: r.open_on,
  abertaEm: r.opened_at,
  criadaEm: r.created_at,
  pronta: !!r.ready,
  editavel: !!r.editable,
});

/** Campos de um objetivo prontos para insert/update (só as colunas que a app pode escrever). */
export const linhaDeObjetivo = (o: NovoObjetivo) => ({
  title: o.titulo,
  category: categoriaParaBd(o.categoria),
  note: o.nota,
  target_date: o.dataAlvo,
});

/** Campos de uma contagem prontos para insert/update. */
export const linhaDeContagem = (c: NovaContagem) => ({
  title: c.titulo,
  day: c.dia,
  emoji: c.emoji,
  yearly: c.anual,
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
  body: m.texto,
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
