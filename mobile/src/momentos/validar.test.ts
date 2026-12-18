import type { Momento } from '../api';
import { formDe, formVazio, validarMomento } from './validar';

const base = { titulo: 'Jantar no Alameda 10', data: '28/11/2026', categoria: '', local: '', texto: '', fotos: [] };

describe('validarMomento', () => {
  it('título e data obrigatórios, com mensagens que dizem o que fazer', () => {
    expect(validarMomento({ ...base, titulo: '   ', data: '' }).erros).toEqual({
      titulo: 'Dá um título a este momento.',
      data: 'Escreve a data do momento.',
    });
  });

  it('data com o formato incompleto: diz como se escreve', () => {
    expect(validarMomento({ ...base, data: '28/11/26' }).erros).toEqual({ data: 'Escreve a data assim: 28/11/2026.' });
    expect(validarMomento({ ...base, data: '2/1' }).erros).toEqual({ data: 'Escreve a data assim: 28/11/2026.' });
  });

  it('data que não existe (31/02): pede para confirmar o dia e o mês', () => {
    expect(validarMomento({ ...base, data: '31/02/2026' }).erros).toEqual({ data: 'Essa data não existe: confirma o dia e o mês.' });
    expect(validarMomento({ ...base, data: '15/13/2026' }).erros).toEqual({ data: 'Essa data não existe: confirma o dia e o mês.' });
  });

  it('dados aparados; opcionais vazios ficam null', () => {
    const r = validarMomento({ ...base, titulo: ' Praia da Luz ', categoria: ' Passeio ', local: '  ', texto: '\n' });
    expect(r.erros).toEqual({});
    expect(r.dados).toEqual({ titulo: 'Praia da Luz', dia: '2026-11-28', categoria: 'Passeio', local: null, texto: null });
  });
});

describe('formulários', () => {
  it('vazio começa em hoje', () => {
    expect(formVazio('2026-12-08')).toMatchObject({ titulo: '', data: '08/12/2026', fotos: [] });
    // Pré-preenchido (de um objetivo cumprido): título e categoria, sempre com a data de hoje.
    expect(formVazio('2026-12-08', { titulo: 'Ir a Roma', categoria: 'Viagem' })).toEqual({ titulo: 'Ir a Roma', data: '08/12/2026', categoria: 'Viagem', local: '', texto: '', fotos: [] });
    expect(formVazio('2026-12-08', { titulo: 'a'.repeat(200) }).titulo).toHaveLength(120);
  });
  it('de um momento guardado', () => {
    const m: Momento = { id: 'm1', autorId: 'u1', titulo: 'O Castelo', dia: '2026-11-02', categoria: null, local: 'Guimarães', texto: null, fotos: ['e/u/a.jpg'], extra: {} };
    expect(formDe(m)).toEqual({
      titulo: 'O Castelo',
      data: '02/11/2026',
      categoria: '',
      local: 'Guimarães',
      texto: '',
      fotos: [{ chave: 'e/u/a.jpg', tipo: 'guardada', caminho: 'e/u/a.jpg' }],
    });
  });
});
