import { TEMAS, razao } from '../tema';
import { fundoAcao, fundoMarcador, letraSobre, pontos135, tintaEscura } from './cores';

// Ângulo CSS equivalente: o vetor (fim − início) em píxeis tem de apontar a 45° (para baixo e à direita).
const angulo = (w: number, h: number) => {
  const { start, end } = pontos135(w, h);
  return (Math.atan2((end.y - start.y) * h, (end.x - start.x) * w) * 180) / Math.PI;
};

describe('pontos135', () => {
  it('num quadrado vai de canto a canto', () => {
    expect(pontos135(40, 40)).toEqual({ start: { x: 0, y: 0 }, end: { x: 1, y: 1 } });
  });
  it.each([
    [343, 48],
    [398, 48],
    [40, 40],
    [48, 200],
  ])('%i×%i dá 135° como o CSS', (w, h) => {
    expect(angulo(w, h)).toBeCloseTo(45, 6);
  });
  it('sem medidas usa canto a canto', () => {
    expect(pontos135(0, 0)).toEqual({ start: { x: 0, y: 0 }, end: { x: 1, y: 1 } });
  });
});


const tema = (id: string, m: 'claro' | 'escuro') => TEMAS.find((t) => t.id === id)![m];

describe('letra sobre as cores do tema (regra 5.12, opção 2)', () => {
  it('Linho claro: coral #E8634F intacto com letra escura (5,2)', () => {
    const c = tema('linho', 'claro');
    const a = fundoAcao(c);
    expect(a.cor).toBe('#E8634F');
    expect(a.texto).toBe(c.texto);
    expect(razao(a.cor, a.texto)).toBeGreaterThanOrEqual(5.1);
  });

  it('Linho escuro: o mesmo coral (não o vermelho escurecido), com a tinta escura', () => {
    const c = tema('linho', 'escuro');
    const a = fundoAcao(c);
    expect(a.cor).toBe('#E8634F');
    expect(a.texto).toBe(tintaEscura(c));
  });

  it('Sálvia claro mantém o verde com letra branca', () => {
    const a = fundoAcao(tema('salvia', 'claro'));
    expect(a).toMatchObject({ cor: '#2F6B55', texto: '#FFFFFF' });
  });

  it('todas as paragens de todos os temas chegam a 4,5 com a letra escolhida', () => {
    for (const t of TEMAS) {
      for (const m of ['claro', 'escuro'] as const) {
        const c = t[m];
        const a = fundoAcao(c);
        for (const x of a.gradiente ?? [a.cor]) expect(razao(x, a.texto)).toBeGreaterThanOrEqual(4.5);
        for (const cor of [c.eu, c.par]) {
          const mk = fundoMarcador(cor, c);
          expect(razao(mk.fundo, mk.texto)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('só mexe na cor quando nenhuma letra passa', () => {
    const c = tema('linho', 'claro');
    expect(letraSobre(['#E8634F'], c).cores).toEqual(['#E8634F']);
    const r = letraSobre(['#808080'], c); // cinzento médio: nem branco nem escuro chegam a 4,5
    expect(r.cores[0]).not.toBe('#808080');
    expect(razao(r.cores[0], r.texto)).toBeGreaterThanOrEqual(4.5);
  });

  it('tinta escura: o texto no claro, o fundo no escuro', () => {
    expect(tintaEscura(tema('linho', 'claro'))).toBe('#1D1B19');
    expect(tintaEscura(tema('linho', 'escuro'))).toBe('#141210');
  });
});
