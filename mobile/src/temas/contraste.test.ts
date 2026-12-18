import { ajustarParaContraste, razao } from './contraste';

describe('contraste', () => {
  it('preto sobre branco é 21', () => {
    expect(razao('#000', '#fff')).toBeCloseTo(21, 1);
  });
  it('é simétrica e 1 para cores iguais', () => {
    expect(razao('#123456', '#123456')).toBeCloseTo(1, 5);
    expect(razao('#123456', '#fff')).toBeCloseTo(razao('#fff', '#123456'), 5);
  });
  it('escurece uma cor clara sobre fundo claro', () => {
    const r = ajustarParaContraste('#FFD54F', '#FFFFFF');
    expect(razao(r, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });
  it('clareia uma cor escura sobre fundo escuro', () => {
    const r = ajustarParaContraste('#222244', '#121212');
    expect(razao(r, '#121212')).toBeGreaterThanOrEqual(4.5);
  });
  it('não mexe numa cor que já cumpre', () => {
    expect(ajustarParaContraste('#000000', '#FFFFFF').toLowerCase()).toBe('#000000');
  });
});
