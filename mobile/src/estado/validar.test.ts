import { codigoEmailCompleto, emailValido, normalizarCodigoEspaco, normalizarCodigoEmail, nomeLimpo } from './validar';

describe('validar', () => {
  it('emailValido', () => {
    expect(emailValido('marina@exemplo.pt')).toBe(true);
    expect(emailValido('  roberto@exemplo.pt ')).toBe(true);
    expect(emailValido('marina@exemplo')).toBe(false);
    expect(emailValido('marina exemplo.pt')).toBe(false);
    expect(emailValido('')).toBe(false);
  });

  it('normalizarCodigoEmail só guarda dígitos (máx. 6)', () => {
    expect(normalizarCodigoEmail(' 12 34-56 7')).toBe('123456');
    expect(codigoEmailCompleto('123456')).toBe(true);
    expect(codigoEmailCompleto('12345')).toBe(false);
  });

  it('normalizarCodigoEspaco aceita minúsculas e espaços', () => {
    expect(normalizarCodigoEspaco(' ab c2 34 ')).toBe('ABC234');
    expect(normalizarCodigoEspaco('abc-234')).toBe('ABC234');
    expect(normalizarCodigoEspaco('abcdefgh')).toBe('ABCDEF');
  });

  it('nomeLimpo tira espaços e corta em 40', () => {
    expect(nomeLimpo('  Marina ')).toBe('Marina');
    expect(nomeLimpo('x'.repeat(50))).toHaveLength(40);
  });
});
