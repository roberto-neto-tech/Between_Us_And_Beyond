import { capsulaDe, baralhoDaBd, baralhoParaBd, categoriaDaBd, categoriaParaBd, colunasDeEspaco, contagemDe, linhaDeContagem, linhaDeObjetivo, objetivoDe, corDaBd, corParaBd, diaDiarioDe, espacoDe, linhaDeMomento, membroDe, momentoDe, perfilDe, perguntaDe, respostaDe, resumoNosDe, tratamentoDaBd, tratamentoParaBd } from './mapeadores';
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

  it('baralho_ida_e_volta', () => {
    const bd = ['fun', 'romantic', 'deep', 'future', 'travel', 'proust', 'daily', 'custom'];
    const app = ['divertidas', 'romanticas', 'profundas', 'futuro', 'viagens', 'proust', 'hoje', 'nossas'];
    expect(bd.map(baralhoDaBd)).toEqual(app);
    expect(app.map(baralhoParaBd)).toEqual(bd);
    expect(bd.map((b) => baralhoParaBd(baralhoDaBd(b)))).toEqual(bd);
  });

  it('perguntaDe converte as colunas', () => {
    expect(
      perguntaDe({ id: 'q1', deck: 'daily', body: 'O que te fez sorrir hoje?', position: 3, publish_on: '2026-12-21', active: true, space_id: null, author_id: null, created_at: '2026-12-18T10:00:00Z' }),
    ).toEqual({ id: 'q1', baralho: 'hoje', texto: 'O que te fez sorrir hoje?', posicao: 3, publicarEm: '2026-12-21', autorId: null, criadaEm: '2026-12-18T10:00:00Z' });
    expect(
      perguntaDe({ id: 'q2', deck: 'custom', body: 'Nossa', position: 0, publish_on: null, active: true, space_id: 'e1', author_id: 'u1', created_at: '2026-12-18T10:00:00Z' }),
    ).toMatchObject({ baralho: 'nossas', publicarEm: null, autorId: 'u1' });
  });

  it('respostaDe: às cegas (partner_answer nulo) e revelada', () => {
    const linha = {
      question_id: 'q1', deck: 'romantic', question_body: 'Onde foi?', question_active: false,
      my_answer: null, my_updated_at: null, partner_answered: true, partner_answer: null, partner_updated_at: null,
    };
    expect(respostaDe(linha)).toEqual({
      perguntaId: 'q1', baralho: 'romanticas', pergunta: 'Onde foi?', ativa: false,
      minha: null, minhaEm: null, parRespondeu: true, parResposta: null, parEm: null,
    });
    expect(
      respostaDe({ ...linha, my_answer: 'Na praia.', my_updated_at: '2026-12-18T10:00:00Z', partner_answer: 'No comboio.', partner_updated_at: '2026-12-17T09:00:00Z' }),
    ).toMatchObject({ minha: 'Na praia.', minhaEm: '2026-12-18T10:00:00Z', parResposta: 'No comboio.', parEm: '2026-12-17T09:00:00Z' });
    expect(respostaDe({ ...linha, partner_answered: null }).parRespondeu).toBe(false);
  });

  it('resumoNosDe: sem linha dá zeros', () => {
    const zeros = { perguntasPorResponder: 0, objetivosCumpridos: 0, objetivosTotal: 0, capsulasParaAbrir: 0 };
    expect(resumoNosDe(undefined)).toEqual(zeros);
    expect(resumoNosDe({ questions_waiting: 1, goals_done: 2, goals_total: 5, capsules_to_open: 1 }))
      .toEqual({ perguntasPorResponder: 1, objetivosCumpridos: 2, objetivosTotal: 5, capsulasParaAbrir: 1 });
  });

  it('categorias_ida_e_volta', () => {
    const bd = ['travel', 'milestones', 'dates', 'home', 'other'];
    const app = ['viagem', 'marcos', 'encontros', 'casa', 'outros'];
    expect(bd.map(categoriaDaBd)).toEqual(app);
    expect(app.map(categoriaParaBd)).toEqual(bd);
    expect(bd.map((c) => categoriaParaBd(categoriaDaBd(c)))).toEqual(bd);
    // Um valor que a app ainda não conhece não parte a lista: fica em "outros".
    expect(categoriaDaBd('pets')).toBe('outros');
  });

  it('objetivoDe e linhaDeObjetivo', () => {
    const linha = {
      id: 'g1', space_id: 'e1', author_id: 'u1', title: 'Ir a Roma', category: 'travel', note: null, target_date: '2027-05-01',
      done_at: '2026-12-18T10:00:00Z', done_by: 'u2', created_at: '2026-12-01T09:00:00Z', updated_at: '2026-12-18T10:00:00Z',
    };
    expect(objetivoDe(linha)).toEqual({
      id: 'g1', autorId: 'u1', titulo: 'Ir a Roma', categoria: 'viagem', nota: null, dataAlvo: '2027-05-01',
      cumpridoEm: '2026-12-18T10:00:00Z', cumpridoPor: 'u2', criadoEm: '2026-12-01T09:00:00Z',
    });
    // Só as colunas que a app pode escrever: quem cumpriu é do servidor.
    expect(linhaDeObjetivo({ titulo: 'Ir a Roma', categoria: 'encontros', nota: 'Em maio.', dataAlvo: null }))
      .toEqual({ title: 'Ir a Roma', category: 'dates', note: 'Em maio.', target_date: null });
  });

  it('contagemDe e linhaDeContagem', () => {
    const linha = { id: 'c1', space_id: 'e1', author_id: 'u1', title: 'Roma', day: '2027-01-05', emoji: '✈️', yearly: false, created_at: '2026-12-01T09:00:00Z' };
    expect(contagemDe(linha)).toEqual({ id: 'c1', autorId: 'u1', titulo: 'Roma', dia: '2027-01-05', emoji: '✈️', anual: false });
    expect(linhaDeContagem({ titulo: 'Anos', dia: '1993-12-20', emoji: null, anual: true }))
      .toEqual({ title: 'Anos', day: '1993-12-20', emoji: null, yearly: true });
  });

  it('capsulaDe: fechada para quem a recebe (body nulo), e sem destinatário', () => {
    const linha = {
      id: 'k1', author_id: 'u2', recipient_id: 'u1', title: 'Para o nosso aniversário', body: null, open_on: '2027-02-14',
      opened_at: null, created_at: '2026-12-18T10:00:00Z', ready: false, editable: false,
    };
    expect(capsulaDe(linha)).toEqual({
      id: 'k1', autorId: 'u2', destinatarioId: 'u1', titulo: 'Para o nosso aniversário', texto: null, abreEm: '2027-02-14',
      abertaEm: null, criadaEm: '2026-12-18T10:00:00Z', pronta: false, editavel: false,
    });
    expect(capsulaDe({ ...linha, body: 'Olá.', opened_at: '2027-02-14T09:30:00Z', ready: true }))
      .toMatchObject({ texto: 'Olá.', abertaEm: '2027-02-14T09:30:00Z', pronta: true });
    // Quem a recebia apagou a conta: a carta fica com quem a escreveu, sem destinatário.
    expect(capsulaDe({ ...linha, author_id: 'u1', recipient_id: null, body: 'Olá.' })).toMatchObject({ autorId: 'u1', destinatarioId: null });
    expect(capsulaDe({ ...linha, ready: null, editable: null })).toMatchObject({ pronta: false, editavel: false });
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
