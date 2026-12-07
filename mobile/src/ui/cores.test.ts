import { pontos135 } from './cores';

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
