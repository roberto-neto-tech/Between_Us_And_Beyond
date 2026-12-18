import { hojeLocal, diasAtras, podeEscrever, fusoAparelho, formatarDia, mesAno, rotuloDia, diaCurto, diaPorExtenso, mascaraData, lerData, paraCampoData, mascaraHora, lerHora } from './datas';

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

  it('rotuloDia: "Hoje · 8 dez", "Ontem · 7 dez" e "6 dez"', () => {
    expect(rotuloDia('2026-12-08', '2026-12-08')).toBe('Hoje · 8 dez');
    expect(rotuloDia('2026-12-07', '2026-12-08')).toBe('Ontem · 7 dez');
    expect(rotuloDia('2026-12-06', '2026-12-08')).toBe('6 dez');
  });
});

describe('datas dos momentos', () => {
  it('diaCurto: sem o ano no ano de hoje, com o ano nos outros', () => {
    expect(diaCurto('2026-11-28', '2026-12-08')).toBe('28 nov');
    expect(diaCurto('2025-11-28', '2026-12-08')).toBe('28 nov 2025');
  });
  it('diaPorExtenso', () => {
    expect(diaPorExtenso('2026-11-28')).toBe('28 de novembro de 2026');
    expect(diaPorExtenso('2026-03-01')).toBe('1 de março de 2026');
  });
  it('mascaraData: só algarismos, com as barras nos sítios', () => {
    expect(mascaraData('2')).toBe('2');
    expect(mascaraData('281')).toBe('28/1');
    expect(mascaraData('28112026')).toBe('28/11/2026');
    expect(mascaraData('28/11/2026')).toBe('28/11/2026');
    expect(mascaraData('28-11-2026999')).toBe('28/11/2026');
    expect(mascaraData('28/')).toBe('28/');
    expect(mascaraData('')).toBe('');
  });
  it('lerData: DD/MM/AAAA → AAAA-MM-DD, ou null se não existir', () => {
    expect(lerData('28/11/2026')).toBe('2026-11-28');
    expect(lerData('1/2/2026')).toBeNull();
    expect(lerData('31/02/2026')).toBeNull();
    expect(lerData('29/02/2028')).toBe('2028-02-29');
    expect(lerData('00/01/2026')).toBeNull();
    expect(lerData('15/13/2026')).toBeNull();
    expect(lerData('15/12/0999')).toBeNull();
  });
  it('paraCampoData', () => {
    expect(paraCampoData('2026-11-28')).toBe('28/11/2026');
  });
});

describe('horas', () => {
  it('mascaraHora põe os dois pontos', () => {
    expect(mascaraHora('2')).toBe('2');
    expect(mascaraHora('21')).toBe('21');
    expect(mascaraHora('21:')).toBe('21:');
    expect(mascaraHora('2130')).toBe('21:30');
    expect(mascaraHora('21:305')).toBe('21:30');
    expect(mascaraHora('ab9')).toBe('9');
  });
  it('lerHora aceita 00:00 a 23:59', () => {
    expect(lerHora('21:00')).toBe('21:00');
    expect(lerHora('00:00')).toBe('00:00');
    expect(lerHora('23:59')).toBe('23:59');
    expect(lerHora('24:00')).toBeNull();
    expect(lerHora('21:60')).toBeNull();
    expect(lerHora('9:00')).toBeNull();
  });
});
