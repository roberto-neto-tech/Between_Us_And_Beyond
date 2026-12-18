import { pt } from './pt';

export { SUGESTOES_CATEGORIA, SUGESTOES_NOME } from './pt';
export type ChaveTexto = keyof typeof pt;

export function t(chave: ChaveTexto, vars?: Record<string, string | number>): string {
  let s: string = pt[chave];
  if (vars) {
    for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  }
  return s;
}
