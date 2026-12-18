import { razao } from './contraste';
import { TEMAS, TEMA_PADRAO } from './predefinidos';

describe('temas predefinidos', () => {
  it('tem os três temas e o padrão é linho', () => {
    expect(TEMAS.map((t) => t.id)).toEqual(['linho', 'lilas', 'salvia']);
    expect(TEMA_PADRAO).toBe('linho');
  });
  it('perigo: vermelho no Lilás e na Sálvia, carmim no Linho (o destaque do Linho já é coral)', () => {
    for (const t of TEMAS) {
      const linho = t.id === 'linho';
      expect(t.claro.perigo).toBe(linho ? '#B3204A' : '#C0392B');
      expect(t.escuro.perigo).toBe(linho ? '#F06A8F' : '#E5604F');
    }
  });
  it('"Apagar" nunca tem a mesma cor que "Guardar": ≥ 20° de matiz de cada cor do destaque', () => {
    const matiz = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const max = Math.max(r, g, b);
      const d = max - Math.min(r, g, b);
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return (h * 60 + 360) % 360;
    };
    const dist = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
    for (const t of TEMAS) {
      for (const modo of ['claro', 'escuro'] as const) {
        const c = t[modo];
        for (const x of c.destaqueGradiente ?? [c.destaque]) expect(dist(matiz(c.perigo), matiz(x))).toBeGreaterThanOrEqual(20);
      }
    }
  });
  it('letra sobre o destaque: Linho escura, Lilás clara, Sálvia auto', () => {
    expect(Object.fromEntries(TEMAS.map((t) => [t.id, t.letraAcao]))).toEqual({ linho: 'escura', lilas: 'clara', salvia: 'auto' });
    for (const t of TEMAS) for (const m of [t.claro, t.escuro]) expect(m).toMatchObject({ letraAcao: t.letraAcao, tintaEscura: t.claro.texto });
  });
  it('lilás tem gradiente', () => {
    const l = TEMAS.find((t) => t.id === 'lilas')!;
    expect(l.claro.destaqueGradiente).toEqual(['#8B5CF6', '#EC4899']);
  });
  for (const t of TEMAS) {
    for (const modo of ['claro', 'escuro'] as const) {
      const c = t[modo];
      it(`${t.id} ${modo}: contraste`, () => {
        expect(razao(c.texto, c.cartao)).toBeGreaterThanOrEqual(7);
        expect(razao(c.suave, c.cartao)).toBeGreaterThanOrEqual(4.5);
        expect(razao(c.destaqueTexto, c.cartao)).toBeGreaterThanOrEqual(4.5);
        expect(razao(c.euTexto, c.cartao)).toBeGreaterThanOrEqual(4.5);
        expect(razao(c.parTexto, c.cartao)).toBeGreaterThanOrEqual(4.5);
        // Textos também aparecem diretamente sobre o fundo e sobre o destaque suave (chips).
        expect(razao(c.suave, c.fundo)).toBeGreaterThanOrEqual(4.5);
        expect(razao(c.destaqueTexto, c.fundo)).toBeGreaterThanOrEqual(4.5);
        expect(razao(c.destaqueTexto, c.destaqueSuave)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});
