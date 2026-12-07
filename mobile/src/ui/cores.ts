import { ajustarParaContraste, razao, type Cores } from '../tema';

const BRANCO = '#FFFFFF';
const MIN = 4.5;

/**
 * Tinta escura do tema: o texto do esquema claro. No esquema escuro, o `texto` é claro e o mais
 * escuro que há é o `fundo` (quase igual ao texto do claro), por isso usa-se o mais escuro dos dois.
 */
export function tintaEscura(c: Cores): string {
  return razao(c.texto, '#000000') <= razao(c.fundo, '#000000') ? c.texto : c.fundo;
}

/**
 * Letra para cores do tema (uma cor ou as paragens de um gradiente), pela regra do Roberto (5.12):
 * fica a cor do tema e escolhe-se a letra, branca ou escura, que passa 4,5 em todas as paragens
 * (se as duas passarem, a de mais contraste). Só se nenhuma passar se escurece/clareia a cor,
 * para a letra que já estava mais perto.
 */
export function letraSobre(cores: string[], c: Cores): { cores: string[]; texto: string } {
  const pior = (t: string) => Math.min(...cores.map((x) => razao(t, x)));
  const escura = tintaEscura(c);
  const texto = pior(escura) > pior(BRANCO) ? escura : BRANCO;
  if (pior(texto) >= MIN) return { cores, texto };
  return { cores: cores.map((x) => ajustarParaContraste(x, texto, MIN)), texto };
}

/** Fundo e letra das ações (botão primário, botão de ícone): o destaque, ou o gradiente do Lilás. */
export function fundoAcao(c: Cores): { cor: string; gradiente?: [string, string]; texto: string } {
  const g = c.destaqueGradiente;
  const r = letraSobre(g ? [g[0], g[1]] : [c.destaque], c);
  return { cor: r.cores[0], gradiente: g ? [r.cores[0], r.cores[1]] : undefined, texto: r.texto };
}

/** Fundo e letra de um marcador com texto (inicial do avatar), pela mesma regra. */
export function fundoMarcador(cor: string, c: Cores): { fundo: string; texto: string } {
  const r = letraSobre([cor], c);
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
