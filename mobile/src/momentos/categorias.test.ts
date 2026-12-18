import { categoriasSugeridas, MAX_SUGESTOES } from './categorias';

const FIXAS = ['Restaurante', 'Passeio', 'Viagem', 'Data especial', 'Casa'];
const m = (categoria: string | null, dia = '2026-01-01') => ({ categoria, dia });

describe('categoriasSugeridas', () => {
  it('sem momentos: só as fixas', () => {
    expect(categoriasSugeridas([], FIXAS)).toEqual(FIXAS);
  });

  it('as usadas vêm primeiro (mais usadas à frente) e as fixas que faltam a seguir, sem repetir', () => {
    const lista = [m('Concerto'), m('Passeio'), m('Concerto'), m(null), m('  ')];
    expect(categoriasSugeridas(lista, FIXAS)).toEqual(['Concerto', 'Passeio', 'Restaurante', 'Viagem', 'Data especial', 'Casa']);
  });

  it('maiúsculas e espaços não contam; fica a forma do momento mais recente; empate → a mais recente', () => {
    const lista = [m('praia', '2026-01-01'), m(' Praia ', '2026-05-01'), m('Cinema', '2026-03-01'), m('Teatro', '2026-04-01')];
    expect(categoriasSugeridas(lista, []).slice(0, 3)).toEqual(['Praia', 'Teatro', 'Cinema']);
  });

  it(`no máximo ${MAX_SUGESTOES}`, () => {
    const lista = Array.from({ length: 20 }, (_, i) => m(`Cat ${i}`));
    expect(categoriasSugeridas(lista, FIXAS)).toHaveLength(MAX_SUGESTOES);
  });
});
