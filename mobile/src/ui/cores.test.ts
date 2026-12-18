import { TEMAS, gerarTema, razao } from '../tema';
import { destaqueEscurecido, fundoAcao, fundoMarcador, letraSobre, pontos135, tintaEscura, veu } from './cores';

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

describe('letra sobre o destaque, por tema (letraAcao)', () => {
  it('Linho ("escura"): coral #E8634F intacto com letra escura (5,2), no claro e no escuro', () => {
    for (const m of ['claro', 'escuro'] as const) {
      const a = fundoAcao(tema('linho', m));
      expect(a).toMatchObject({ cor: '#E8634F', texto: '#1D1B19' });
      expect(razao(a.cor, a.texto)).toBeGreaterThanOrEqual(5.1);
    }
  });

  it('Lilás ("clara"): letra branca; as paragens escurecem só o necessário (só a luminosidade)', () => {
    for (const m of ['claro', 'escuro'] as const) {
      const a = fundoAcao(tema('lilas', m));
      expect(a.texto).toBe('#FFFFFF');
      expect(a.gradiente).toEqual(['#8655F6', '#E2177B']);
      for (const x of a.gradiente!) {
        expect(razao(x, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
        expect(razao(x, '#FFFFFF')).toBeLessThan(4.7); // o mínimo, não mais escuro do que isso
      }
    }
  });

  it('Sálvia ("auto"): verde com branco no claro; verde claro com a tinta escura no escuro', () => {
    expect(fundoAcao(tema('salvia', 'claro'))).toMatchObject({ cor: '#2F6B55', texto: '#FFFFFF' });
    expect(fundoAcao(tema('salvia', 'escuro'))).toMatchObject({ cor: '#5FB08F', texto: '#1A1F1B' });
  });

  it('personalizados ("auto"): mantêm a cor e escolhem a letra que passa', () => {
    const p = gerarTema({ id: 'p', nome: 'P', base: 'quente', destaque: '#E8634F', eu: '#5B6CF0', par: '#E8634F' });
    expect(p.letraAcao).toBe('auto');
    expect(fundoAcao(p.claro).cor).toBe('#E8634F');
    const verde = gerarTema({ id: 'v', nome: 'V', base: 'neutra', destaque: '#2F6B55', eu: '#2F6B55', par: '#E58E6C' });
    expect(fundoAcao(verde.claro)).toMatchObject({ cor: '#2F6B55', texto: '#FFFFFF' });
  });

  it('todas as paragens de todos os temas chegam a 4,5 com a letra escolhida (ações e marcadores)', () => {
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

  it('auto: só mexe na cor quando nenhuma letra passa', () => {
    const c = tema('salvia', 'claro');
    expect(letraSobre(['#E8634F'], c).cores).toEqual(['#E8634F']);
    const r = letraSobre(['#808080'], c); // cinzento médio: nem branco nem escuro chegam a 4,5
    expect(r.cores[0]).not.toBe('#808080');
    expect(razao(r.cores[0], r.texto)).toBeGreaterThanOrEqual(4.5);
    // Escurece (letra branca), nunca clareia.
    expect(r.texto).toBe('#FFFFFF');
    expect(razao(r.cores[0], '#FFFFFF')).toBeLessThan(4.7);
  });

  it('destaqueEscurecido: só quando nenhuma letra passava', () => {
    const cinza = gerarTema({ id: 'g', nome: 'G', base: 'quente', destaque: '#808080', eu: '#5B6CF0', par: '#E8634F' });
    expect(destaqueEscurecido(cinza.claro)).toBe(true);
    const coral = gerarTema({ id: 'c', nome: 'C', base: 'quente', destaque: '#E8634F', eu: '#5B6CF0', par: '#E8634F' });
    expect(destaqueEscurecido(coral.claro)).toBe(false);
    for (const t of TEMAS) expect(destaqueEscurecido(t.claro)).toBe(t.id === 'lilas');
  });

  it('tinta escura: o texto do esquema claro, também no modo escuro (nunca o fundo escuro)', () => {
    for (const t of TEMAS) {
      expect(tintaEscura(t.claro)).toBe(t.claro.texto);
      expect(tintaEscura(t.escuro)).toBe(t.claro.texto);
      expect(tintaEscura(t.escuro)).not.toBe(t.escuro.fundo);
    }
    expect(tintaEscura(tema('linho', 'escuro'))).toBe('#1D1B19');
  });
});

describe('veu', () => {
  it('tinta escura do tema translúcida: 0,4 no claro, 0,6 no escuro', () => {
    const linho = TEMAS.find((t) => t.id === 'linho')!;
    expect(veu(linho.claro, false)).toBe('rgba(29,27,25,0.4)');
    expect(veu(linho.escuro, true)).toBe('rgba(29,27,25,0.6)');
  });
});
