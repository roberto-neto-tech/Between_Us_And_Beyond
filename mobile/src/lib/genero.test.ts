import { em, perguntaDiario, oA } from './genero';

describe('genero', () => {
  it('em', () => {
    expect(em('Roberto', 'ele')).toBe('no Roberto');
    expect(em('Marina', 'ela')).toBe('na Marina');
    expect(em('Alex', 'neutro')).toBe('em Alex');
  });
  it('perguntaDiario', () => {
    expect(perguntaDiario('Roberto', 'ele')).toBe('O que amaste hoje no Roberto?');
    expect(perguntaDiario('Marina', 'ela')).toBe('O que amaste hoje na Marina?');
    expect(perguntaDiario('Alex', 'neutro')).toBe('O que amaste hoje em Alex?');
  });
  it('oA', () => {
    expect(oA('Roberto', 'ele')).toBe('o Roberto');
    expect(oA('Marina', 'ela')).toBe('a Marina');
    expect(oA('Alex', 'neutro')).toBe('Alex');
  });
});
