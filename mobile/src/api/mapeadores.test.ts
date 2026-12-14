import { colunasDeEspaco, corDaBd, corParaBd, diaDiarioDe, espacoDe, linhaDeMomento, membroDe, momentoDe, perfilDe, tratamentoDaBd, tratamentoParaBd } from './mapeadores';
import { criarCacheUrls } from './cacheUrls';

describe('mapeadores', () => {
  it('perfilDe converte e corta a hora para HH:MM', () => {
    expect(
      perfilDe({ user_id: 'u1', name: 'Marina', pronoun: 'she', timezone: 'Europe/Lisbon', reminder_enabled: true, reminder_time: '21:00:00' }),
    ).toEqual({ userId: 'u1', nome: 'Marina', tratamento: 'ela', fuso: 'Europe/Lisbon', lembreteAtivo: true, lembreteHora: '21:00' });
  });

  it('espacoDe converte colunas e assume plano grátis por omissão', () => {
    const e = espacoDe({
      id: 'e1', code: 'ABC234', relationship_start: '2020-02-14', closed: false, plan: 'free',
      name: null, icon_emoji: '💛', icon_color: 'amber', icon_photo: null,
    });
    expect(e).toEqual({
      id: 'e1', codigo: 'ABC234', inicioRelacao: '2020-02-14', fechado: false, plano: 'gratis',
      nome: null, iconeEmoji: '💛', iconeCor: 'ambar', iconeFoto: null,
    });
  });

  it('espacoDe guarda created_at quando vem', () => {
    const base = { id: 'e1', code: 'ABC234', relationship_start: null, closed: true, plan: 'free', name: null, icon_emoji: null, icon_color: null, icon_photo: null };
    expect(espacoDe({ ...base, created_at: '2025-03-01T10:00:00Z' }).criadoEm).toBe('2025-03-01T10:00:00Z');
    expect(espacoDe({ ...base, plan: 'paid' }).plano).toBe('pago');
  });

  it('os valores guardados (inglês) viram os da app (português), e vice-versa', () => {
    expect(['he', 'she', 'neutral'].map(tratamentoDaBd)).toEqual(['ele', 'ela', 'neutro']);
    expect(['ele', 'ela', 'neutro'].map(tratamentoParaBd)).toEqual(['he', 'she', 'neutral']);
    const bd = ['amber', 'coral', 'pink', 'lilac', 'blue', 'mint', 'green', 'grey'];
    const app = ['ambar', 'coral', 'rosa', 'lilas', 'azul', 'menta', 'verde', 'cinza'];
    expect(bd.map(corDaBd)).toEqual(app);
    expect(app.map(corParaBd)).toEqual(bd);
    expect(corDaBd(null)).toBeNull();
    expect(corParaBd(null)).toBeNull();
    expect(['active', 'archived', 'left'].map((status) => membroDe({ user_id: 'u1', status }).estado)).toEqual(['ativo', 'arquivado', 'saiu']);
  });

  it('diaDiarioDe trata nulos como falso', () => {
    expect(diaDiarioDe({ day: '2026-12-01', my_text: null, partner_wrote: null, partner_text: null, partner_deleted: null })).toEqual({
      dia: '2026-12-01', meuTexto: null, parEscreveu: false, parTexto: null, parApagado: false,
    });
  });

  it('momentoDe e linhaDeMomento', () => {
    const m = momentoDe({
      id: 'm1', author_id: 'u1', title: 'Praia', day: '2026-08-01', category: null, location: 'Nazaré',
      body: null, photos: null, extra: null,
    });
    expect(m.fotos).toEqual([]);
    expect(m.extra).toEqual({});
    expect(m.autorId).toBe('u1');
    expect(linhaDeMomento({ titulo: 'Praia', dia: '2026-08-01', categoria: null, local: 'Nazaré', texto: null, fotos: ['a/b/c.jpg'], extra: {} }))
      .toEqual({ title: 'Praia', day: '2026-08-01', category: null, location: 'Nazaré', body: null, photos: ['a/b/c.jpg'], extra: {} });
  });

  it('colunasDeEspaco só inclui o que foi passado', () => {
    expect(colunasDeEspaco({ nome: 'Nós' })).toEqual({ name: 'Nós' });
    expect(colunasDeEspaco({ iconeEmoji: '💛', iconeFoto: null })).toEqual({ icon_emoji: '💛', icon_photo: null });
    expect(colunasDeEspaco({ iconeCor: 'rosa' })).toEqual({ icon_color: 'pink' });
    expect(colunasDeEspaco({ iconeCor: null })).toEqual({ icon_color: null });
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
