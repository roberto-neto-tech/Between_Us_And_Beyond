import { ErroApp } from '../api/erros';
import { limparContagem, limparObjetivo, validarContagem, validarObjetivo } from './validar';

const objetivo = { titulo: 'Ir a Roma', categoria: 'viagem' as const, nota: '', data: '' };
const contagem = { titulo: 'Roma', data: '05/01/2027', emoji: '', anual: false };
const codigo = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return e instanceof ErroApp ? e.codigo : 'outro erro';
  }
  return 'sem erro';
};

describe('validarObjetivo', () => {
  it('título vazio ou com 121 caracteres', () => {
    expect(validarObjetivo({ ...objetivo, titulo: '   ' })).toEqual({ erros: { titulo: 'Dá um título a este objetivo.' }, dados: null });
    expect(validarObjetivo({ ...objetivo, titulo: 'a'.repeat(121) })).toEqual({ erros: { titulo: 'O título pode ter até 120 caracteres.' }, dados: null });
    expect(validarObjetivo({ ...objetivo, titulo: ` ${'a'.repeat(120)} ` }).dados?.titulo).toHaveLength(120);
  });

  it('nota com 1001 caracteres', () => {
    expect(validarObjetivo({ ...objetivo, nota: 'a'.repeat(1001) })).toEqual({ erros: { nota: 'A nota pode ter até 1000 caracteres.' }, dados: null });
    expect(validarObjetivo({ ...objetivo, nota: 'a'.repeat(1000) }).erros).toEqual({});
  });

  it('a data é opcional; se vier, tem de existir', () => {
    expect(validarObjetivo({ ...objetivo, data: ' ' }).dados?.dataAlvo).toBeNull();
    expect(validarObjetivo({ ...objetivo, data: '5/1/27' }).erros).toEqual({ data: 'Escreve a data assim: 28/11/2026.' });
    expect(validarObjetivo({ ...objetivo, data: '31/02/2027' }).erros).toEqual({ data: 'Essa data não existe: confirma o dia e o mês.' });
    expect(validarObjetivo({ ...objetivo, data: '05/01/2027' }).dados?.dataAlvo).toBe('2027-01-05');
  });

  it('dados aparados; nota vazia fica null', () => {
    expect(validarObjetivo({ titulo: '  Ir a Roma ', categoria: 'viagem', nota: ' \n', data: '' })).toEqual({
      erros: {},
      dados: { titulo: 'Ir a Roma', categoria: 'viagem', nota: null, dataAlvo: null },
    });
    expect(validarObjetivo({ ...objetivo, nota: '  Em maio.  ' }).dados?.nota).toBe('Em maio.');
  });

  it('vários erros de uma vez', () => {
    expect(Object.keys(validarObjetivo({ titulo: '', categoria: 'outros', nota: 'a'.repeat(1001), data: '32/01/2027' }).erros)).toEqual(['titulo', 'nota', 'data']);
  });
});

describe('validarContagem', () => {
  it('título vazio ou com 61 caracteres', () => {
    expect(validarContagem({ ...contagem, titulo: '' }).erros).toEqual({ titulo: 'Dá um título a esta contagem.' });
    expect(validarContagem({ ...contagem, titulo: 'a'.repeat(61) }).erros).toEqual({ titulo: 'O título pode ter até 60 caracteres.' });
    expect(validarContagem({ ...contagem, titulo: 'a'.repeat(60) }).erros).toEqual({});
  });

  it('a data é obrigatória e tem de existir', () => {
    expect(validarContagem({ ...contagem, data: '' }).erros).toEqual({ data: 'Escreve a data da contagem.' });
    expect(validarContagem({ ...contagem, data: '5/1' }).erros).toEqual({ data: 'Escreve a data assim: 28/11/2026.' });
    expect(validarContagem({ ...contagem, data: '30/02/2027' })).toEqual({ erros: { data: 'Essa data não existe: confirma o dia e o mês.' }, dados: null });
  });

  it('dados aparados; emoji vazio fica null', () => {
    expect(validarContagem({ titulo: ' Roma ', data: '05/01/2027', emoji: ' ', anual: false })).toEqual({
      erros: {},
      dados: { titulo: 'Roma', dia: '2027-01-05', emoji: null, anual: false },
    });
    expect(validarContagem({ ...contagem, emoji: ' ✈️ ', anual: true }).dados).toMatchObject({ emoji: '✈️', anual: true });
  });

  it('o emoji é curto (16 caracteres, como na base de dados)', () => {
    expect(validarContagem({ ...contagem, emoji: '👨‍👩‍👧‍👦' }).erros).toEqual({});
    expect(validarContagem({ ...contagem, emoji: 'a'.repeat(17) }).erros).toEqual({ emoji: 'Aqui cabe só um emoji.' });
  });
});

describe('limpar (antes de gravar)', () => {
  it('limparObjetivo apara o título e a nota', () => {
    expect(limparObjetivo({ titulo: '  Ir a Roma  ', categoria: 'viagem', nota: '  Em maio. ', dataAlvo: '2027-05-01' }))
      .toEqual({ titulo: 'Ir a Roma', categoria: 'viagem', nota: 'Em maio.', dataAlvo: '2027-05-01' });
    expect(limparObjetivo({ titulo: 'Ir a Roma', categoria: 'viagem', nota: '   ', dataAlvo: null }).nota).toBeNull();
  });

  it('limparObjetivo recusa o que a base de dados recusaria', () => {
    const base = { categoria: 'outros' as const, nota: null, dataAlvo: null };
    expect(codigo(() => limparObjetivo({ ...base, titulo: '  ' }))).toBe('texto_vazio');
    expect(codigo(() => limparObjetivo({ ...base, titulo: 'a'.repeat(121) }))).toBe('texto_longo');
    expect(codigo(() => limparObjetivo({ ...base, titulo: 'a', nota: 'a'.repeat(1001) }))).toBe('texto_longo');
    expect(codigo(() => limparObjetivo({ ...base, titulo: 'a'.repeat(120), nota: 'a'.repeat(1000) }))).toBe('sem erro');
  });

  it('limparContagem apara o título e o emoji', () => {
    expect(limparContagem({ titulo: ' Roma ', dia: '2027-01-05', emoji: ' ✈️ ', anual: false }))
      .toEqual({ titulo: 'Roma', dia: '2027-01-05', emoji: '✈️', anual: false });
    expect(limparContagem({ titulo: 'Roma', dia: '2027-01-05', emoji: '  ', anual: true })).toMatchObject({ emoji: null, anual: true });
    const base = { dia: '2027-01-05', emoji: null, anual: false };
    expect(codigo(() => limparContagem({ ...base, titulo: ' ' }))).toBe('texto_vazio');
    expect(codigo(() => limparContagem({ ...base, titulo: 'a'.repeat(61) }))).toBe('texto_longo');
    expect(codigo(() => limparContagem({ ...base, titulo: 'a', emoji: 'a'.repeat(17) }))).toBe('texto_longo');
  });
});
