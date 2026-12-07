import { eFocoVisivel } from './foco';

describe('eFocoVisivel', () => {
  it('usa :focus-visible do alvo', () => {
    expect(eFocoVisivel({ target: { matches: (s: string) => s === ':focus-visible' } })).toBe(true);
    expect(eFocoVisivel({ nativeEvent: { target: { matches: () => false } } })).toBe(false);
  });
  it('sem forma de saber, mostra o anel', () => {
    expect(eFocoVisivel({})).toBe(true);
    expect(eFocoVisivel(null)).toBe(true);
  });
});
