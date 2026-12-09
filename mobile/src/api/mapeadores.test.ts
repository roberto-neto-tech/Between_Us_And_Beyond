import { colunasDeEspaco, diaDiarioDe, espacoDe, linhaDeMomento, momentoDe, perfilDe } from './mapeadores';
import { criarCacheUrls } from './cacheUrls';

describe('mapeadores', () => {
  it('perfilDe converte e corta a hora para HH:MM', () => {
    expect(
      perfilDe({ user_id: 'u1', nome: 'Marina', tratamento: 'ela', fuso: 'Europe/Lisbon', lembrete_ativo: true, lembrete_hora: '21:00:00' }),
    ).toEqual({ userId: 'u1', nome: 'Marina', tratamento: 'ela', fuso: 'Europe/Lisbon', lembreteAtivo: true, lembreteHora: '21:00' });
  });

  it('espacoDe converte colunas e assume plano grátis por omissão', () => {
    const e = espacoDe({
      id: 'e1', codigo: 'ABC234', inicio_relacao: '2020-02-14', fechado: false, plano: 'gratis',
      nome: null, icone_emoji: '💛', icone_cor: 'ambar', icone_foto: null,
    });
    expect(e).toEqual({
      id: 'e1', codigo: 'ABC234', inicioRelacao: '2020-02-14', fechado: false, plano: 'gratis',
      nome: null, iconeEmoji: '💛', iconeCor: 'ambar', iconeFoto: null,
    });
  });

  it('espacoDe guarda criado_em quando vem', () => {
    const base = { id: 'e1', codigo: 'ABC234', inicio_relacao: null, fechado: true, plano: 'gratis', nome: null, icone_emoji: null, icone_cor: null, icone_foto: null };
    expect(espacoDe({ ...base, criado_em: '2025-03-01T10:00:00Z' }).criadoEm).toBe('2025-03-01T10:00:00Z');
  });

  it('diaDiarioDe trata nulos como falso', () => {
    expect(diaDiarioDe({ dia: '2026-12-01', meu_texto: null, par_escreveu: null, par_texto: null, par_apagado: null })).toEqual({
      dia: '2026-12-01', meuTexto: null, parEscreveu: false, parTexto: null, parApagado: false,
    });
  });

  it('momentoDe e linhaDeMomento', () => {
    const m = momentoDe({
      id: 'm1', autor_id: 'u1', titulo: 'Praia', dia: '2026-08-01', categoria: null, local: 'Nazaré',
      texto: null, fotos: null, extra: null,
    });
    expect(m.fotos).toEqual([]);
    expect(m.extra).toEqual({});
    expect(m.autorId).toBe('u1');
    expect(linhaDeMomento({ titulo: 'Praia', dia: '2026-08-01', categoria: null, local: 'Nazaré', texto: null, fotos: ['a/b/c.jpg'], extra: {} }))
      .toEqual({ titulo: 'Praia', dia: '2026-08-01', categoria: null, local: 'Nazaré', texto: null, fotos: ['a/b/c.jpg'], extra: {} });
  });

  it('colunasDeEspaco só inclui o que foi passado', () => {
    expect(colunasDeEspaco({ nome: 'Nós' })).toEqual({ nome: 'Nós' });
    expect(colunasDeEspaco({ iconeEmoji: '💛', iconeFoto: null })).toEqual({ icone_emoji: '💛', icone_foto: null });
  });
});

describe('criarCacheUrls', () => {
  it('guarda e expira', () => {
    let t = 0;
    const c = criarCacheUrls(1000, () => t);
    c.guardar('a', 'http://x');
    expect(c.obter('a')).toBe('http://x');
    t = 999;
    expect(c.obter('a')).toBe('http://x');
    t = 1000;
    expect(c.obter('a')).toBeUndefined();
    expect(c.obter('b')).toBeUndefined();
  });
});
