import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const mockRpc = jest.fn();
const mockApagar = jest.fn();
const mockInvocar = jest.fn();
const mockSessao = jest.fn();
const mockSair = jest.fn();
const mockApple = jest.fn();

jest.mock('../lib/supabase', () => ({
  supabase: {
    rpc: (...a: unknown[]) => mockRpc(...a),
    from: (tabela: string) => ({
      delete: () => ({ eq: (coluna: string, valor: string) => mockApagar(tabela, coluna, valor) }),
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
