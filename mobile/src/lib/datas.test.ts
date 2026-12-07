import { hojeLocal, diasAtras, podeEscrever, fusoAparelho, formatarDia, mesAno } from './datas';

describe('datas', () => {
  it('podeEscrever', () => {
    expect(podeEscrever('2026-12-01', '2026-12-08')).toBe(true);
    expect(podeEscrever('2026-12-08', '2026-12-08')).toBe(true);
    expect(podeEscrever('2026-11-30', '2026-12-08')).toBe(false);
    expect(podeEscrever('2026-12-09', '2026-12-08')).toBe(false);
  });
  it('diasAtras', () => {
    expect(diasAtras('2026-12-01', '2026-12-08')).toBe(7);
    expect(diasAtras('2026-11-30', '2026-12-01')).toBe(1);
  });
  it('formatarDia e mesAno', () => {
    expect(formatarDia('2026-12-05')).toBe('5 dez');
    expect(mesAno('2026-12-05')).toBe('Dezembro 2026');
  });
  it('hojeLocal usa a data local', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 5, 23, 59));
    expect(hojeLocal()).toBe('2026-12-05');
    jest.useRealTimers();
  });
  it('fusoAparelho', () => {
    expect(typeof fusoAparelho()).toBe('string');
  });
});
