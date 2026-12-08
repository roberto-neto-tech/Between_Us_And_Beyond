import { separadores } from './separadores';

describe('separadores', () => {
  it('Diário · Momentos · Nós, com os ícones das maquetas (Nós = coração)', () => {
    expect(separadores()).toEqual([
      { chave: 'diario', icone: 'diario', rotulo: 'Diário' },
      { chave: 'momentos', icone: 'momentos', rotulo: 'Momentos' },
      { chave: 'nos', icone: 'coracao', rotulo: 'Nós' },
    ]);
  });
});
