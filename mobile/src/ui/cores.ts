import { ajustarParaContraste, type Cores } from '../tema';

/**
 * Fundo das ações (botão primário, botão de ícone): o destaque (ou o gradiente do Lilás),
 * escurecido/clareado só o necessário para o texto `sobreDestaque` ter contraste 4,5.
 */
export function fundoAcao(c: Cores): { cor: string; gradiente?: [string, string] } {
  const aj = (x: string) => ajustarParaContraste(x, c.sobreDestaque);
  const g = c.destaqueGradiente;
  return { cor: aj(g ? g[0] : c.destaque), gradiente: g ? [aj(g[0]), aj(g[1])] : undefined };
}

/** Fundo de um marcador com texto (inicial do avatar): `eu`/`par` com contraste 4,5 para `sobreDestaque`. */
export function fundoMarcador(cor: string, c: Cores): string {
  return ajustarParaContraste(cor, c.sobreDestaque);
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
