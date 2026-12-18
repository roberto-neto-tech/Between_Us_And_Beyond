import { razao } from './contraste';
import { gerarTema } from './gerar';

describe('gerarTema', () => {
  for (const base of ['quente', 'neutra', 'fria'] as const) {
    it(`base ${base} com amarelo-claro mantém contraste`, () => {
      const t = gerarTema({ id: 'p1', nome: 'Meu', base, destaque: '#FFF176', eu: '#FFEB3B', par: '#FFE082' });
      for (const c of [t.claro, t.escuro]) {
        expect(razao(c.destaqueTexto, c.cartao)).toBeGreaterThanOrEqual(4.5);
        expect(razao(c.euTexto, c.cartao)).toBeGreaterThanOrEqual(4.5);
        expect(razao(c.parTexto, c.cartao)).toBeGreaterThanOrEqual(4.5);
        expect(razao(c.texto, c.cartao)).toBeGreaterThanOrEqual(7);
        expect(razao(c.suave, c.cartao)).toBeGreaterThanOrEqual(4.5);
        expect(razao(c.sobreDestaque, c.destaque)).toBeGreaterThanOrEqual(4.5);
        expect(c.destaqueGradiente).toBeUndefined();
      }
    });
  }
  it('eu e par ficam como foram escolhidos (só marcadores)', () => {
    const t = gerarTema({ id: 'x', nome: 'N', base: 'neutra', destaque: '#336699', eu: '#FFEB3B', par: '#FFE082' });
    expect(t.claro.eu).toBe('#FFEB3B');
    expect(t.claro.par).toBe('#FFE082');
  });
  it('usa id e nome', () => {
    const t = gerarTema({ id: 'x', nome: 'Nome', base: 'neutra', destaque: '#336699', eu: '#336699', par: '#CC3366' });
    expect(t.id).toBe('x');
    expect(t.nome).toBe('Nome');
    expect(t.claro.fundo).toBe('#F6F6F7');
    expect(t.escuro.fundo).toBe('#121212');
  });
});
