import { ajustarParaContraste, razao, type Cores } from '../tema';

const BRANCO = '#FFFFFF';
const MIN = 4.5;

/** Tinta escura do tema: o `texto` do esquema claro (também no modo escuro). */
export function tintaEscura(c: Cores): string {
  return c.tintaEscura;
}

/**
 * Letra para cores do tema (uma cor ou as paragens de um gradiente), com contraste 4,5 em todas.
 * - `clara`/`escura`: a letra é essa; se uma paragem não chegar, muda só a luminosidade (HSL) dela,
 *   o mínimo necessário (escurece para letra clara, clareia para letra escura).
 * - `auto` (regra 5.12): fica a cor do tema e escolhe-se a letra, branca ou escura, que passa
 *   (se as duas passarem, a de mais contraste); só se nenhuma passar se escurece a cor, o mínimo
 *   necessário, e a letra fica branca.
 */
export function letraSobre(cores: string[], c: Cores, pref: Cores['letraAcao'] = c.letraAcao): { cores: string[]; texto: string } {
  const pior = (t: string) => Math.min(...cores.map((x) => razao(t, x)));
  const escura = tintaEscura(c);
  let texto = pref === 'clara' ? BRANCO : pref === 'escura' ? escura : pior(escura) > pior(BRANCO) ? escura : BRANCO;
  if (pior(texto) >= MIN) return { cores, texto };
  if (pref === 'auto') texto = BRANCO;
  return { cores: cores.map((x) => ajustarParaContraste(x, texto, MIN)), texto };
}

/** O destaque do tema teve de escurecer para a letra dos botões se ler (nenhuma passava). */
export function destaqueEscurecido(c: Cores): boolean {
  return fundoAcao(c).cor.toUpperCase() !== (c.destaqueGradiente?.[0] ?? c.destaque).toUpperCase();
}

/** Fundo e letra das ações (botão primário, botão de ícone): o destaque, ou o gradiente do Lilás. */
export function fundoAcao(c: Cores): { cor: string; gradiente?: [string, string]; texto: string } {
  const g = c.destaqueGradiente;
  const r = letraSobre(g ? [g[0], g[1]] : [c.destaque], c);
  return { cor: r.cores[0], gradiente: g ? [r.cores[0], r.cores[1]] : undefined, texto: r.texto };
}

/**
 * Fundo e letra de um marcador com texto (inicial do avatar). Segue a letra clara dos temas que a
 * pedem (Lilás); nos outros, a regra `auto` — a letra escura do Linho é só para o coral dos botões.
 */
export function fundoMarcador(cor: string, c: Cores): { fundo: string; texto: string } {
  const r = letraSobre([cor], c, c.letraAcao === 'clara' ? 'clara' : 'auto');
  return { fundo: r.cores[0], texto: r.texto };
}

/**
 * Pontos de início/fim (frações da caixa) que dão um gradiente a 135° como o `linear-gradient(135deg, …)`
 * das maquetas, qualquer que seja a proporção da caixa (num quadrado: canto a canto).
 */
export function pontos135(largura: number, altura: number) {
  if (!(largura > 0) || !(altura > 0)) return { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } };
  const sx = (largura - altura) / (4 * largura);
  const sy = (altura - largura) / (4 * altura);
  return { start: { x: sx, y: sy }, end: { x: 1 - sx, y: 1 - sy } };
}

/** Véu por trás de uma folha: a tinta escura do tema, translúcida (mais densa no escuro). */
export function veu(c: Cores, escuro: boolean): string {
  const h = c.tintaEscura.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${escuro ? 0.6 : 0.4})`;
}
