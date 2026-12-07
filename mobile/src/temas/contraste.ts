function rgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminancia(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste WCAG 2.x entre duas cores hexadecimais (1 a 21). */
export function razao(a: string, b: string): number {
  const la = luminancia(a);
  const lb = luminancia(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function paraHsl(hex: string): [number, number, number] {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

function deHsl(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const p = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${p(r)}${p(g)}${p(b)}`.toUpperCase();
}

/**
 * Escurece (fundo claro) ou clareia (fundo escuro) a cor, em HSL, até a razão
 * contra o fundo ser pelo menos `min`. Devolve a cor original se já cumpre.
 */
export function ajustarParaContraste(cor: string, fundo: string, min = 4.5): string {
  if (razao(cor, fundo) >= min) return cor;
  const [h, s, l0] = paraHsl(cor);
  const subir = luminancia(fundo) < 0.5;
  let l = l0;
  for (let i = 0; i < 200; i++) {
    l = subir ? l + 0.005 : l - 0.005;
    l = Math.min(1, Math.max(0, l));
    const c = deHsl(h, s, l);
    if (razao(c, fundo) >= min) return c;
    if (l === 0 || l === 1) break;
  }
  return subir ? '#FFFFFF' : '#000000';
}
