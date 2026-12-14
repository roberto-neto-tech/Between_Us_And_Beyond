// Nome e ícone do espaço do casal (5.11), e os dias juntos (puro, testado em espaco.test.ts).
import type { Espaco } from '../api';
import { t } from '../textos';
import { diasAtras } from './datas';

/** O nome do espaço, ou o nome da app quando ainda não escolheram nenhum. */
export function nomeDoEspaco(e: Pick<Espaco, 'nome'> | null | undefined): string {
  return e?.nome ?? t('nomeApp');
}

/** Máximo de caracteres de um nome escrito em "Outro…" (o mesmo limite da tabela `spaces`). */
export const NOME_ESPACO_MAX = 30;

/** O nome escrito em "Outro…", aparado; null se estiver vazio ou passar do limite. */
export function nomeEspacoValido(s: string): string | null {
  const n = s.trim();
  return n.length >= 1 && n.length <= NOME_ESPACO_MAX ? n : null;
}

/** Os 20 emojis da app atual (src/app.html, ICONES). */
export const EMOJIS_ESPACO = ['🐚', '🥾', '⛰️', '🏖️', '🏙️', '🌲', '🚲', '⛵', '✈️', '🚆', '🚗', '🏕️', '🏰', '🗺️', '🧭', '🌋', '🍷', '☀️', '❄️', '❤️'] as const;

/** As 8 cores do ícone (chaves da app; em `spaces.icon_color` ficam em inglês: ver `corParaBd` em api/mapeadores). */
export const CORES_ICONE = ['ambar', 'coral', 'rosa', 'lilas', 'azul', 'menta', 'verde', 'cinza'] as const;
export type CorIcone = (typeof CORES_ICONE)[number];

/**
 * Cor de fundo de cada chave. São conteúdo escolhido pelo casal (como uma foto), iguais em todos os
 * temas e nos dois modos; o emoji por cima não precisa de contraste.
 */
export const HEX_ICONE: Record<CorIcone, string> = {
  ambar: '#F6C453',
  coral: '#F08A6C',
  rosa: '#F29BC0',
  lilas: '#B9A3F5',
  azul: '#8DB8F2',
  menta: '#8FD9C2',
  verde: '#9BC58A',
  cinza: '#C9C4BE',
};

/** Por defeito (emoji sem cor guardada): âmbar. */
export const COR_ICONE_PADRAO: CorIcone = 'ambar';

export function corIcone(chave: string | null | undefined): string {
  return HEX_ICONE[(CORES_ICONE as readonly string[]).includes(chave ?? '') ? (chave as CorIcone) : COR_ICONE_PADRAO];
}

/** Dias desde o início da relação até hoje (0 se o início for hoje ou no futuro). */
export function diasJuntosDesde(inicio: string, hoje: string): number {
  return Math.max(0, diasAtras(inicio, hoje));
}

/** O espaço anterior a mostrar: o criado mais recentemente (sem data vai para o fim). Não confia na ordem da api. */
export function espacoMaisRecente<T extends Pick<Espaco, 'criadoEm'>>(lista: readonly T[]): T | null {
  const ordenada = [...lista].sort((a, b) => (b.criadoEm ?? '').localeCompare(a.criadoEm ?? ''));
  return ordenada[0] ?? null;
}
