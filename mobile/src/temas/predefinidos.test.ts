import { razao } from './contraste';
import { TEMAS, TEMA_PADRAO } from './predefinidos';

describe('temas predefinidos', () => {
  it('tem os três temas e o padrão é linho', () => {
    expect(TEMAS.map((t) => t.id)).toEqual(['linho', 'lilas', 'salvia']);
    expect(TEMA_PADRAO).toBe('linho');
  });
  it('perigo igual em todos', () => {
    for (const t of TEMAS) {
      expect(t.claro.perigo).toBe('#C0392B');
      expect(t.escuro.perigo).toBe('#E5604F');
    }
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
