import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const mockRpc = jest.fn();
const mockApagar = jest.fn();
const mockApagarLinhas = jest.fn();
const mockLer = jest.fn();
const mockOrdem = jest.fn();
const mockFiltro = jest.fn();
const mockInserir = jest.fn();
const mockAtualizar = jest.fn();
const mockInvocar = jest.fn();
const mockSessao = jest.fn();
const mockSair = jest.fn();
const mockApple = jest.fn();

jest.mock('../lib/supabase', () => ({
  supabase: {
    rpc: (...a: unknown[]) => mockRpc(...a),
    from: (tabela: string) => ({
      // `select('*').eq(...).order(...)`: a lista de uma tabela; `.maybeSingle()`: uma linha só.
      select: (colunas: string) => {
        const pedido: Record<string, unknown> = {};
        const fim = () => mockLer(tabela, colunas);
        Object.assign(pedido, {
          eq: () => pedido,
          or: (filtro: string) => (mockFiltro(tabela, 'or', filtro), pedido),
          is: (coluna: string, valor: unknown) => (mockFiltro(tabela, 'is', coluna, valor), pedido),
          order: (coluna: string, opc?: unknown) => (mockOrdem(tabela, coluna, opc), pedido),
          maybeSingle: fim,
          then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(fim()).then(res, rej),
        });
        return pedido;
      },
      insert: (valores: unknown) => ({ select: () => ({ single: () => mockInserir(tabela, valores) }) }),
      update: (valores: unknown) => ({
        eq: (coluna: string, valor: string) => ({ select: () => ({ single: () => mockAtualizar(tabela, valores, coluna, valor) }) }),
      }),
      delete: () => ({
        eq: (coluna: string, valor: string) =>
          // `await ...eq()` (sem linhas de volta) ou `...eq().select('id')` (com as linhas apagadas)
          Object.assign(mockApagar(tabela, coluna, valor), { select: (colunas: string) => mockApagarLinhas(tabela, coluna, valor, colunas) }),
      }),
    }),
    functions: { invoke: (...a: unknown[]) => mockInvocar(...a) },
    auth: { getSession: () => mockSessao(), signOut: (...a: unknown[]) => mockSair(...a) },
  },
}));
jest.mock('expo-apple-authentication', () => ({ signInAsync: (...a: unknown[]) => mockApple(...a) }));
jest.mock('expo-web-browser', () => ({ maybeCompleteAuthSession: jest.fn() }));
jest.mock('expo-crypto', () => ({}));
jest.mock('expo-file-system', () => ({}));
jest.mock('expo-image-manipulator', () => ({}));
jest.mock('expo-linking', () => ({}));
jest.mock('../momentos/fotos', () => ({ LARGURA_ICONE: 400, LARGURA_MAX: 1600, prepararFoto: jest.fn() }));

const TOKEN = 'ExponentPushToken[aparelho]';
const CHAVE = 'avisos.token';
const sessaoCom = (app_metadata: Record<string, unknown>) => ({ data: { session: { user: { id: 'u1', app_metadata } } }, error: null });

/** Carrega o módulo de novo (como depois de fechar e abrir a app: a memória perde-se, o AsyncStorage não). */
function abrirApp() {
  let api!: typeof import('./supabase').apiSupabase;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- carregar de novo é o que se quer testar
    api = require('./supabase').apiSupabase;
  });
  return api;
}

async function codigoDoErro(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? 'sem_codigo';
  }
  return 'nao_falhou';
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  Platform.OS = 'ios';
  mockRpc.mockResolvedValue({ data: null, error: null });
  mockApagar.mockResolvedValue({ error: null });
  mockApagarLinhas.mockResolvedValue({ data: [], error: null });
  mockLer.mockImplementation(async (tabela: string) => ({ data: tabela === 'members' ? { space_id: 'e1' } : [], error: null }));
  mockInserir.mockResolvedValue({ data: null, error: null });
  mockAtualizar.mockResolvedValue({ data: null, error: null });
  mockInvocar.mockResolvedValue({ data: { ok: true }, error: null });
  mockSair.mockResolvedValue({ error: null });
  mockSessao.mockResolvedValue(sessaoCom({ provider: 'email', providers: ['email'] }));
});

describe('registarDispositivo', () => {
  it('regista pela função register_device (o token passa para esta conta) e lembra-o no aparelho', async () => {
    await abrirApp().registarDispositivo(TOKEN, 'ios');
    expect(mockRpc).toHaveBeenCalledWith('register_device', { p_token: TOKEN, p_platform: 'ios' });
    expect(await AsyncStorage.getItem(CHAVE)).toBe(TOKEN);
  });

  it('se o servidor recusar, falha e não lembra o token', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'invalid_token' } });
    expect(await codigoDoErro(abrirApp().registarDispositivo('lixo', 'ios'))).toBe('token_invalido');
    expect(await AsyncStorage.getItem(CHAVE)).toBeNull();
  });
});

describe('terminarSessao', () => {
  it('apaga o token deste aparelho antes de sair', async () => {
    const api = abrirApp();
    await api.registarDispositivo(TOKEN, 'ios');
    await api.terminarSessao();
    expect(mockApagar).toHaveBeenCalledWith('devices', 'token', TOKEN);
    expect(mockSair).toHaveBeenCalledTimes(1);
    expect(mockApagar.mock.invocationCallOrder[0]).toBeLessThan(mockSair.mock.invocationCallOrder[0]);
    expect(await AsyncStorage.getItem(CHAVE)).toBeNull();
  });

  it('depois de fechar e abrir a app ainda sabe que token apagar', async () => {
    await abrirApp().registarDispositivo(TOKEN, 'ios');
    await abrirApp().terminarSessao();
    expect(mockApagar).toHaveBeenCalledWith('devices', 'token', TOKEN);
    expect(await AsyncStorage.getItem(CHAVE)).toBeNull();
  });

  it('se apagar o token falhar, sai na mesma e continua a lembrá-lo', async () => {
    const api = abrirApp();
    await api.registarDispositivo(TOKEN, 'ios');
    mockApagar.mockRejectedValueOnce(new TypeError('Network request failed'));
    await api.terminarSessao();
    expect(mockSair).toHaveBeenCalledTimes(1);
    expect(await AsyncStorage.getItem(CHAVE)).toBe(TOKEN);
    mockApagar.mockResolvedValueOnce({ error: { message: 'failed' } });
    await api.terminarSessao();
    expect(await AsyncStorage.getItem(CHAVE)).toBe(TOKEN);
  });

  it('sem token registado não apaga nada', async () => {
    await abrirApp().terminarSessao();
    expect(mockApagar).not.toHaveBeenCalled();
    expect(mockSair).toHaveBeenCalledTimes(1);
  });
});

describe('entrarEspaco', () => {
  const linha = { id: 'e1', code: 'ABC234', relationship_start: null, plan: 'free', closed: false, name: null, icon_emoji: null, icon_color: null, icon_photo: null, created_at: '2026-12-13T10:00:00Z' };

  it('chama join_with_code e devolve o espaço', async () => {
    mockRpc.mockResolvedValue({ data: { space: linha }, error: null });
    const e = await abrirApp().entrarEspaco('abc234');
    expect(mockRpc).toHaveBeenCalledWith('join_with_code', { p_code: 'abc234' });
    expect(e).toMatchObject({ id: 'e1', codigo: 'ABC234' });
  });

  it('o erro devolvido pelo servidor vira ErroApp com esse código', async () => {
    const casos = [['invalid_code', 'codigo_invalido'], ['space_full', 'espaco_cheio'], ['too_many_attempts', 'demasiadas_tentativas']];
    for (const [error, codigo] of casos) {
      mockRpc.mockResolvedValue({ data: { error }, error: null });
      expect(await codigoDoErro(abrirApp().entrarEspaco('ZZZZZZ'))).toBe(codigo);
    }
    mockRpc.mockResolvedValue({ data: null, error: null });
    expect(await codigoDoErro(abrirApp().entrarEspaco('ZZZZZZ'))).toBe('desconhecido');
  });
});

describe('perguntas às cegas', () => {
  it('responderPergunta chama answer_question', async () => {
    await abrirApp().responderPergunta('q1', 'olá');
    expect(mockRpc).toHaveBeenCalledWith('answer_question', { p_question: 'q1', p_text: 'olá' });
  });

  it('responderPergunta: o erro do servidor vira o código da app', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'question_not_found' } });
    expect(await codigoDoErro(abrirApp().responderPergunta('q1', 'olá'))).toBe('pergunta_inexistente');
  });

  it('respostasPerguntas mapeia as linhas e, sem espaço, passa p_space: undefined', async () => {
    mockRpc.mockResolvedValue({
      data: [{
        question_id: 'q1', deck: 'daily', question_body: 'O que te fez sorrir hoje?', question_active: true,
        my_answer: null, my_updated_at: null, partner_answered: true, partner_answer: null, partner_updated_at: null,
      }],
      error: null,
    });
    const api = abrirApp();
    expect(await api.respostasPerguntas()).toEqual([{
      perguntaId: 'q1', baralho: 'hoje', pergunta: 'O que te fez sorrir hoje?', ativa: true,
      minha: null, minhaEm: null, parRespondeu: true, parResposta: null, parEm: null,
    }]);
    expect(mockRpc).toHaveBeenCalledWith('question_answers_list', { p_space: undefined });
    await api.respostasPerguntas('e-antigo');
    expect(mockRpc).toHaveBeenLastCalledWith('question_answers_list', { p_space: 'e-antigo' });
    mockRpc.mockResolvedValue({ data: null, error: null });
    expect(await api.respostasPerguntas()).toEqual([]);
  });

  it('perguntas: só o catálogo e as do espaço ativo (as de um espaço arquivado ficam de fora)', async () => {
    await abrirApp().perguntas();
    expect(mockFiltro.mock.calls).toEqual([['questions', 'or', 'space_id.is.null,space_id.eq.e1']]);
  });

  it('perguntas: sem espaço ativo, só o catálogo', async () => {
    mockLer.mockImplementation(async (tabela: string) => ({ data: tabela === 'members' ? null : [], error: null }));
    expect(await abrirApp().perguntas()).toEqual([]);
    expect(mockFiltro.mock.calls).toEqual([['questions', 'is', 'space_id', null]]);
  });

  it('apagarPergunta sem linhas dá pergunta_com_respostas', async () => {
    expect(await codigoDoErro(abrirApp().apagarPergunta('q1'))).toBe('pergunta_com_respostas');
    expect(mockApagarLinhas).toHaveBeenCalledWith('questions', 'id', 'q1', 'id');
    mockApagarLinhas.mockResolvedValue({ data: [{ id: 'q1' }], error: null });
    expect(await codigoDoErro(abrirApp().apagarPergunta('q1'))).toBe('nao_falhou');
  });

  it('resumoNos vazio dá zeros', async () => {
    const zeros = { perguntasPorResponder: 0, objetivosCumpridos: 0, objetivosTotal: 0, capsulasParaAbrir: 0 };
    expect(await abrirApp().resumoNos()).toEqual(zeros);
    mockRpc.mockResolvedValue({ data: [], error: null });
    expect(await abrirApp().resumoNos()).toEqual(zeros);
    expect(mockRpc).toHaveBeenLastCalledWith('nos_summary');
  });

  it('resumoNos lê a primeira linha de nos_summary', async () => {
    mockRpc.mockResolvedValue({ data: [{ questions_waiting: 2, goals_done: 1, goals_total: 4, capsules_to_open: 3 }], error: null });
    expect(await abrirApp().resumoNos()).toEqual({ perguntasPorResponder: 2, objetivosCumpridos: 1, objetivosTotal: 4, capsulasParaAbrir: 3 });
  });
});

describe('objetivos e contagens', () => {
  const objetivo = {
    id: 'g1', space_id: 'e1', author_id: 'u1', title: 'Ir a Roma', category: 'travel', note: null, target_date: null,
    done_at: null, done_by: null, created_at: '2026-12-01T09:00:00Z', updated_at: '2026-12-01T09:00:00Z',
  };
  const contagem = { id: 'c1', space_id: 'e1', author_id: 'u1', title: 'Roma', day: '2027-01-05', emoji: '✈️', yearly: false, created_at: '2026-12-01T09:00:00Z' };

  it('marcarObjetivo(id, false) envia done_at: null; (id, true) envia a hora de agora', async () => {
    mockAtualizar.mockResolvedValue({ data: objetivo, error: null });
    const api = abrirApp();
    expect(await api.marcarObjetivo('g1', false)).toMatchObject({ id: 'g1', cumpridoEm: null, cumpridoPor: null });
    expect(mockAtualizar).toHaveBeenLastCalledWith('goals', { done_at: null }, 'id', 'g1');

    const antes = Date.now();
    mockAtualizar.mockResolvedValue({ data: { ...objetivo, done_at: '2026-12-18T10:00:00Z', done_by: 'u1' }, error: null });
    expect(await api.marcarObjetivo('g1', true)).toMatchObject({ cumpridoEm: '2026-12-18T10:00:00Z', cumpridoPor: 'u1' });
    const [, valores] = mockAtualizar.mock.calls[1] as [string, { done_at: string }];
    // Só `done_at`: quem cumpriu é o servidor que escreve.
    expect(Object.keys(valores)).toEqual(['done_at']);
    expect(valores.done_at).toBe(new Date(valores.done_at).toISOString());
    expect(Date.parse(valores.done_at)).toBeGreaterThanOrEqual(antes);
    expect(Date.parse(valores.done_at)).toBeLessThanOrEqual(Date.now());
  });

  it('guardarObjetivo novo: apara o título e a nota e grava no meu espaço, em meu nome', async () => {
    mockInserir.mockResolvedValue({ data: objetivo, error: null });
    const o = await abrirApp().guardarObjetivo({ titulo: '  Ir a Roma  ', categoria: 'viagem', nota: '  Em maio.\n', dataAlvo: '2027-05-01' });
    expect(mockInserir).toHaveBeenCalledWith('goals', {
      title: 'Ir a Roma', category: 'travel', note: 'Em maio.', target_date: '2027-05-01', space_id: 'e1', author_id: 'u1',
    });
    expect(o).toMatchObject({ id: 'g1', titulo: 'Ir a Roma', categoria: 'viagem' });
    await abrirApp().guardarObjetivo({ titulo: 'Ir a Roma', categoria: 'outros', nota: '   ', dataAlvo: null });
    expect(mockInserir).toHaveBeenLastCalledWith('goals', expect.objectContaining({ category: 'other', note: null }));
  });

  it('guardarObjetivo com id: atualiza só as colunas editáveis, aparadas', async () => {
    mockAtualizar.mockResolvedValue({ data: objetivo, error: null });
    await abrirApp().guardarObjetivo({ id: 'g1', titulo: ' Ir a Roma ', categoria: 'encontros', nota: ' ', dataAlvo: null });
    expect(mockAtualizar).toHaveBeenCalledWith('goals', { title: 'Ir a Roma', category: 'dates', note: null, target_date: null }, 'id', 'g1');
    expect(mockInserir).not.toHaveBeenCalled();
  });

  it('título vazio ou longo não chega ao servidor', async () => {
    const api = abrirApp();
    const base = { categoria: 'outros' as const, nota: null, dataAlvo: null };
    expect(await codigoDoErro(api.guardarObjetivo({ ...base, titulo: '   ' }))).toBe('texto_vazio');
    expect(await codigoDoErro(api.guardarObjetivo({ ...base, id: 'g1', titulo: 'a'.repeat(121) }))).toBe('texto_longo');
    expect(await codigoDoErro(api.guardarObjetivo({ ...base, titulo: 'a', nota: 'a'.repeat(1001) }))).toBe('texto_longo');
    expect(await codigoDoErro(api.guardarContagem({ titulo: ' ', dia: '2027-01-05', emoji: null, anual: false }))).toBe('texto_vazio');
    expect(await codigoDoErro(api.guardarContagem({ id: 'c1', titulo: 'a'.repeat(61), dia: '2027-01-05', emoji: null, anual: false }))).toBe('texto_longo');
    expect(mockInserir).not.toHaveBeenCalled();
    expect(mockAtualizar).not.toHaveBeenCalled();
  });

  it('guardarContagem: apara o título e o emoji, ao criar e ao editar', async () => {
    mockInserir.mockResolvedValue({ data: contagem, error: null });
    mockAtualizar.mockResolvedValue({ data: contagem, error: null });
    const api = abrirApp();
    expect(await api.guardarContagem({ titulo: '  Roma ', dia: '2027-01-05', emoji: ' ✈️ ', anual: false }))
      .toEqual({ id: 'c1', autorId: 'u1', titulo: 'Roma', dia: '2027-01-05', emoji: '✈️', anual: false });
    expect(mockInserir).toHaveBeenCalledWith('countdowns', { title: 'Roma', day: '2027-01-05', emoji: '✈️', yearly: false, space_id: 'e1', author_id: 'u1' });
    await api.guardarContagem({ id: 'c1', titulo: ' Anos do Tiago ', dia: '1993-12-20', emoji: '  ', anual: true });
    expect(mockAtualizar).toHaveBeenCalledWith('countdowns', { title: 'Anos do Tiago', day: '1993-12-20', emoji: null, yearly: true }, 'id', 'c1');
  });

  it('o erro do servidor ao gravar vira o código da app', async () => {
    mockInserir.mockResolvedValue({ data: null, error: { message: 'space_closed' } });
    expect(await codigoDoErro(abrirApp().guardarObjetivo({ titulo: 'Ir a Roma', categoria: 'viagem', nota: null, dataAlvo: null }))).toBe('espaco_fechado');
    mockAtualizar.mockResolvedValue({ data: null, error: { message: 'space_closed' } });
    expect(await codigoDoErro(abrirApp().marcarObjetivo('g1', true))).toBe('espaco_fechado');
  });

  it('objetivos e contagens leem do meu espaço, ou do que for pedido', async () => {
    mockLer.mockImplementation(async (tabela: string) => ({
      data: tabela === 'members' ? { space_id: 'e1' } : tabela === 'goals' ? [objetivo] : [contagem],
      error: null,
    }));
    const api = abrirApp();
    expect((await api.objetivos()).map((o) => o.id)).toEqual(['g1']);
    expect(mockOrdem).toHaveBeenCalledWith('goals', 'created_at', { ascending: false });
    expect((await api.contagens('e-antigo')).map((c) => c.id)).toEqual(['c1']);
    expect(mockOrdem).toHaveBeenCalledWith('countdowns', 'day', undefined);
    mockLer.mockResolvedValue({ data: null, error: null });
    expect(await api.objetivos('e-antigo')).toEqual([]);
    expect(await api.contagens('e-antigo')).toEqual([]);
  });

  it('apagar sem linhas (não fui eu que criei) dá nao_autorizado', async () => {
    const api = abrirApp();
    expect(await codigoDoErro(api.apagarObjetivo('g1'))).toBe('nao_autorizado');
    expect(mockApagarLinhas).toHaveBeenLastCalledWith('goals', 'id', 'g1', 'id');
    expect(await codigoDoErro(api.apagarContagem('c1'))).toBe('nao_autorizado');
    expect(mockApagarLinhas).toHaveBeenLastCalledWith('countdowns', 'id', 'c1', 'id');
    mockApagarLinhas.mockResolvedValue({ data: [{ id: 'x' }], error: null });
    expect(await codigoDoErro(api.apagarObjetivo('g1'))).toBe('nao_falhou');
    expect(await codigoDoErro(api.apagarContagem('c1'))).toBe('nao_falhou');
  });
});

describe('cápsulas do tempo', () => {
  const linha = {
    id: 'k1', author_id: 'u2', recipient_id: 'u1', title: 'Para ti', body: 'Olá.', open_on: '2026-12-18',
    opened_at: '2026-12-18T09:30:00Z', created_at: '2026-11-01T10:00:00Z', ready: true, editable: false,
  };
  const nova = { titulo: 'Para ti', texto: 'Olá.', abreEm: '2027-02-14' };

  it('capsulas lê por capsules_list, do meu espaço ou do que for pedido', async () => {
    mockRpc.mockResolvedValue({ data: [linha, { ...linha, id: 'k2', body: null, opened_at: null, ready: false }], error: null });
    const api = abrirApp();
    const cs = await api.capsulas();
    expect(mockRpc).toHaveBeenLastCalledWith('capsules_list', { p_space: undefined });
    expect(cs.map((c) => [c.id, c.texto, c.pronta])).toEqual([['k1', 'Olá.', true], ['k2', null, false]]);
    await api.capsulas('e-antigo');
    expect(mockRpc).toHaveBeenLastCalledWith('capsules_list', { p_space: 'e-antigo' });
    mockRpc.mockResolvedValue({ data: null, error: null });
    expect(await api.capsulas()).toEqual([]);
  });

  it('escreverCapsula chama write_capsule e devolve o id', async () => {
    mockRpc.mockResolvedValue({ data: 'k9', error: null });
    expect(await abrirApp().escreverCapsula(nova)).toBe('k9');
    expect(mockRpc).toHaveBeenCalledWith('write_capsule', { p_title: 'Para ti', p_body: 'Olá.', p_open_on: '2027-02-14' });
  });

  it('editarCapsula e apagarCapsula chamam update_capsule e delete_capsule', async () => {
    const api = abrirApp();
    await api.editarCapsula('k1', nova);
    expect(mockRpc).toHaveBeenLastCalledWith('update_capsule', { p_id: 'k1', p_title: 'Para ti', p_body: 'Olá.', p_open_on: '2027-02-14' });
    await api.apagarCapsula('k1');
    expect(mockRpc).toHaveBeenLastCalledWith('delete_capsule', { p_id: 'k1' });
  });

  it('abrirCapsula devolve a primeira linha de open_capsule; sem linha, nao_encontrado', async () => {
    mockRpc.mockResolvedValue({ data: [linha], error: null });
    const api = abrirApp();
    expect(await api.abrirCapsula('k1')).toEqual({
      id: 'k1', autorId: 'u2', destinatarioId: 'u1', titulo: 'Para ti', texto: 'Olá.', abreEm: '2026-12-18',
      abertaEm: '2026-12-18T09:30:00Z', criadaEm: '2026-11-01T10:00:00Z', pronta: true, editavel: false,
    });
    expect(mockRpc).toHaveBeenLastCalledWith('open_capsule', { p_id: 'k1' });
    mockRpc.mockResolvedValue({ data: [], error: null });
    expect(await codigoDoErro(api.abrirCapsula('k1'))).toBe('nao_encontrado');
  });

  it('os erros do servidor viram os códigos da app', async () => {
    const api = abrirApp();
    const casos: [string, string, () => Promise<unknown>][] = [
      ['no_partner', 'sem_par', () => api.escreverCapsula(nova)],
      ['open_date_out_of_range', 'data_fora_do_limite', () => api.escreverCapsula(nova)],
      ['capsule_locked', 'capsula_bloqueada', () => api.editarCapsula('k1', nova)],
      ['not_found', 'nao_encontrado', () => api.apagarCapsula('k1')],
      ['capsule_not_ready', 'capsula_por_abrir', () => api.abrirCapsula('k1')],
    ];
    for (const [bd, app, chamar] of casos) {
      mockRpc.mockResolvedValue({ data: null, error: { message: bd } });
      expect(await codigoDoErro(chamar())).toBe(app);
    }
  });

  it('nada das cápsulas fica guardado no aparelho', async () => {
    mockRpc.mockResolvedValue({ data: [linha], error: null });
    const api = abrirApp();
    await api.capsulas();
    await api.abrirCapsula('k1');
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });
});

describe('funções Edge', () => {
  it('correm sempre em Frankfurt (region: eu-central-1), não na região mais perto do telemóvel', async () => {
    await abrirApp().sairDoEspaco();
    expect(mockInvocar).toHaveBeenLastCalledWith('leave-space', { method: 'POST', region: 'eu-central-1' });
    await abrirApp().apagarConta();
    expect(mockInvocar).toHaveBeenLastCalledWith('delete-account', { method: 'POST', region: 'eu-central-1' });
    for (const chamada of mockInvocar.mock.calls) expect(chamada[1]).toMatchObject({ region: 'eu-central-1' });
  });
});

describe('apagarConta', () => {
  it('conta por email: apaga sem pedir nada à Apple', async () => {
    await abrirApp().apagarConta();
    expect(mockApple).not.toHaveBeenCalled();
    expect(mockInvocar).toHaveBeenCalledWith('delete-account', { method: 'POST', region: 'eu-central-1' });
    expect(mockSair).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('conta Apple no iPhone: pede um código novo à Apple e envia-o para o servidor revogar', async () => {
    mockSessao.mockResolvedValue(sessaoCom({ provider: 'apple', providers: ['apple'] }));
    mockApple.mockResolvedValue({ authorizationCode: 'codigo-novo' });
    await abrirApp().apagarConta();
    expect(mockInvocar).toHaveBeenCalledWith('delete-account', { method: 'POST', region: 'eu-central-1', body: { apple_code: 'codigo-novo' } });
  });

  it('conta com email e Apple ligados também revoga', async () => {
    mockSessao.mockResolvedValue(sessaoCom({ provider: 'email', providers: ['email', 'apple'] }));
    mockApple.mockResolvedValue({ authorizationCode: 'codigo-novo' });
    await abrirApp().apagarConta();
    expect(mockInvocar).toHaveBeenCalledWith('delete-account', { method: 'POST', region: 'eu-central-1', body: { apple_code: 'codigo-novo' } });
  });

  it('se a pessoa fechar a folha da Apple (ou não vier código), apaga a conta na mesma', async () => {
    mockSessao.mockResolvedValue(sessaoCom({ provider: 'apple', providers: ['apple'] }));
    mockApple.mockRejectedValueOnce(Object.assign(new Error('cancelado'), { code: 'ERR_REQUEST_CANCELED' }));
    await abrirApp().apagarConta();
    expect(mockInvocar).toHaveBeenLastCalledWith('delete-account', { method: 'POST', region: 'eu-central-1' });
    mockApple.mockResolvedValueOnce({ authorizationCode: null });
    await abrirApp().apagarConta();
    expect(mockInvocar).toHaveBeenLastCalledWith('delete-account', { method: 'POST', region: 'eu-central-1' });
    expect(mockInvocar).toHaveBeenCalledTimes(2);
  });

  it('no Android não abre a folha da Apple', async () => {
    Platform.OS = 'android';
    mockSessao.mockResolvedValue(sessaoCom({ provider: 'apple', providers: ['apple'] }));
    await abrirApp().apagarConta();
    expect(mockApple).not.toHaveBeenCalled();
    expect(mockInvocar).toHaveBeenCalledWith('delete-account', { method: 'POST', region: 'eu-central-1' });
  });

  it('apagarPedeApple: só é verdade para uma conta com a Apple ligada, no iPhone', async () => {
    expect(await abrirApp().apagarPedeApple()).toBe(false);
    mockSessao.mockResolvedValue(sessaoCom({ provider: 'email', providers: ['email', 'apple'] }));
    expect(await abrirApp().apagarPedeApple()).toBe(true);
    Platform.OS = 'android';
    expect(await abrirApp().apagarPedeApple()).toBe(false);
    Platform.OS = 'ios';
    mockSessao.mockRejectedValue(new Error('sem sessão'));
    expect(await abrirApp().apagarPedeApple()).toBe(false);
    expect(mockApple).not.toHaveBeenCalled();
  });

  it('esquece o token do aparelho; se o servidor falhar, não sai nem esquece', async () => {
    const api = abrirApp();
    await api.registarDispositivo(TOKEN, 'ios');
    mockInvocar.mockResolvedValueOnce({ data: null, error: { message: 'failed' } });
    expect(await codigoDoErro(api.apagarConta())).toBe('falhou');
    expect(mockSair).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem(CHAVE)).toBe(TOKEN);
    await api.apagarConta();
    expect(await AsyncStorage.getItem(CHAVE)).toBeNull();
    expect(mockSair).toHaveBeenCalledWith({ scope: 'local' });
  });
});
