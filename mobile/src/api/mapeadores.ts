import type { DiaDiario, Espaco, Membro, Momento, Perfil, Tratamento } from './tipos';

// Linhas tal como o PostgREST as devolve (snake_case).
export type LinhaPerfil = {
  user_id: string;
  nome: string;
  tratamento: string;
  fuso: string;
  lembrete_ativo: boolean;
  lembrete_hora: string;
};
export type LinhaEspaco = {
  id: string;
  codigo: string;
  inicio_relacao: string | null;
  fechado: boolean;
  plano: string;
  nome: string | null;
  icone_emoji: string | null;
  icone_cor: string | null;
  icone_foto: string | null;
  criado_em?: string;
};
export type LinhaMembro = { user_id: string; estado: string };
export type LinhaDia = {
  dia: string;
  meu_texto: string | null;
  par_escreveu: boolean | null;
  par_texto: string | null;
  par_apagado: boolean | null;
};
export type LinhaMomento = {
  id: string;
  autor_id: string;
  titulo: string;
  dia: string;
  categoria: string | null;
  local: string | null;
  texto: string | null;
  fotos: string[] | null;
  extra: Record<string, unknown> | null;
};

export const perfilDe = (r: LinhaPerfil): Perfil => ({
  userId: r.user_id,
  nome: r.nome,
  tratamento: r.tratamento as Tratamento,
  fuso: r.fuso,
  lembreteAtivo: r.lembrete_ativo,
  // O Postgres devolve `time` como HH:MM:SS.
  lembreteHora: r.lembrete_hora.slice(0, 5),
});

export const espacoDe = (r: LinhaEspaco): Espaco => ({
  id: r.id,
  codigo: r.codigo,
  inicioRelacao: r.inicio_relacao,
  fechado: r.fechado,
  plano: r.plano === 'pago' ? 'pago' : 'gratis',
  nome: r.nome,
  iconeEmoji: r.icone_emoji,
  iconeCor: r.icone_cor,
  iconeFoto: r.icone_foto,
  ...(r.criado_em ? { criadoEm: r.criado_em } : {}),
});

export const membroDe = (r: LinhaMembro): Membro => ({
  userId: r.user_id,
  estado: r.estado as Membro['estado'],
});

export const diaDiarioDe = (r: LinhaDia): DiaDiario => ({
  dia: r.dia,
  meuTexto: r.meu_texto,
  parEscreveu: !!r.par_escreveu,
  parTexto: r.par_texto,
  parApagado: !!r.par_apagado,
});

export const momentoDe = (r: LinhaMomento): Momento => ({
  id: r.id,
  autorId: r.autor_id,
  titulo: r.titulo,
  dia: r.dia,
  categoria: r.categoria,
  local: r.local,
  texto: r.texto,
  fotos: r.fotos ?? [],
  extra: r.extra ?? {},
});

/** Campos de um momento prontos para insert/update. */
export const linhaDeMomento = (m: {
  titulo: string; dia: string; categoria: string | null; local: string | null;
  texto: string | null; fotos: string[]; extra: Record<string, unknown>;
}) => ({
  titulo: m.titulo,
  dia: m.dia,
  categoria: m.categoria,
  local: m.local,
  texto: m.texto,
  fotos: m.fotos,
  extra: m.extra,
});

/** Campos de espaço (camelCase) → colunas atualizáveis; só inclui o que foi passado. */
export function colunasDeEspaco(
  c: Partial<Pick<Espaco, 'nome' | 'iconeEmoji' | 'iconeCor' | 'iconeFoto'>>,
): Record<string, string | null> {
  const mapa = { nome: 'nome', iconeEmoji: 'icone_emoji', iconeCor: 'icone_cor', iconeFoto: 'icone_foto' } as const;
  const out: Record<string, string | null> = {};
  for (const k of Object.keys(mapa) as (keyof typeof mapa)[]) {
    if (k in c) out[mapa[k]] = c[k] ?? null;
  }
  return out;
}
