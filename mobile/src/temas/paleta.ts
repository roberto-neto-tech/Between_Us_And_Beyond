// Paleta e validação do editor de temas personalizados (5.12). Puro, testado em paleta.test.ts.
import type { ChaveTexto } from '../textos';
import type { Base, TemaPers } from './tipos';

/** As 12 cores sugeridas (para o destaque, a minha cor e a do par). */
export const PALETA_TEMA: readonly { hex: string; nome: ChaveTexto }[] = [
  { hex: '#E8634F', nome: 'paleta_coral' },
  { hex: '#C0392B', nome: 'paleta_tomate' },
  { hex: '#F2A93B', nome: 'paleta_ambar' },
  { hex: '#C9A227', nome: 'paleta_mostarda' },
  { hex: '#2F6B55', nome: 'paleta_salvia' },
  { hex: '#1F9D74', nome: 'paleta_esmeralda' },
  { hex: '#13707A', nome: 'paleta_petroleo' },
  { hex: '#3B6FD9', nome: 'paleta_azul' },
  { hex: '#4F5FE0', nome: 'paleta_indigo' },
  { hex: '#7C4DEB', nome: 'paleta_lilas' },
  { hex: '#EC4899', nome: 'paleta_rosa' },
  { hex: '#8E3B6B', nome: 'paleta_ameixa' },
];

export const NOME_TEMA_MAX = 20;
export const BASES_TEMA: readonly Base[] = ['quente', 'neutra', 'fria'];

/** Enquanto se escreve: "#" + até 6 letras/algarismos hexadecimais, em maiúsculas. */
export function mascaraHex(texto: string): string {
  return `#${texto.replace(/[^0-9a-fA-F]/g, '').slice(0, 6).toUpperCase()}`;
}

export const hexValido = (s: string) => /^#[0-9A-F]{6}$/.test(s);

/** Rascunho do editor: o que se escreve (os códigos podem estar a meio). */
export type RascunhoTema = { nome: string; base: Base; destaque: string; eu: string; par: string };

export const RASCUNHO_NOVO: RascunhoTema = { nome: '', base: 'quente', destaque: '#E8634F', eu: '#4F5FE0', par: '#E8634F' };

export function rascunhoDe(p: TemaPers): RascunhoTema {
  return { nome: p.nome, base: p.base, destaque: p.destaque.toUpperCase(), eu: p.eu.toUpperCase(), par: p.par.toUpperCase() };
}

/** O tema pronto a guardar, ou null se o nome estiver vazio/longo ou um código incompleto. */
export function temaDoRascunho(r: RascunhoTema, id: string): TemaPers | null {
  const nome = r.nome.trim();
  if (!nome || nome.length > NOME_TEMA_MAX) return null;
  if (![r.destaque, r.eu, r.par].every(hexValido)) return null;
  return { id, nome, base: r.base, destaque: r.destaque, eu: r.eu, par: r.par };
}
