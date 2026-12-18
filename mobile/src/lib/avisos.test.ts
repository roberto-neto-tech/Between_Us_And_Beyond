import { AppState, Platform } from 'react-native';
import {
  aoAtualizarDiario,
  aoTocarAviso,
  avisosDisponiveis,
  dadosDoAviso,
  destinoDoAviso,
  ligarAvisos,
  pedirAtualizacaoDiario,
  pedirPermissaoERegistar,
} from './avisos';

const mockRegistar = jest.fn();
jest.mock('../api', () => ({ api: { registarDispositivo: (...a: unknown[]) => mockRegistar(...a) } }));

const mockConstantes = { expoConfig: { extra: { eas: { projectId: 'proj-1' } } } as Record<string, unknown> | null };
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return mockConstantes.expoConfig;
    },
  },
}));

const mockDevice = { isDevice: true };
jest.mock('expo-device', () => ({
  get isDevice() {
    return mockDevice.isDevice;
  },
}));

const mockN = {
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(),
  addNotificationReceivedListener: jest.fn(),
  getLastNotificationResponse: jest.fn(),
  AndroidImportance: { DEFAULT: 3 },
};
jest.mock('expo-notifications', () => {
  const chaves = [
    'getPermissionsAsync',
    'requestPermissionsAsync',
    'getExpoPushTokenAsync',
    'setNotificationChannelAsync',
    'setNotificationHandler',
    'addNotificationResponseReceivedListener',
    'addNotificationReceivedListener',
    'getLastNotificationResponse',
  ] as const;
  const m: Record<string, unknown> = { AndroidImportance: { DEFAULT: 3 } };
  for (const k of chaves) m[k] = (...a: unknown[]) => (mockN[k] as (...x: unknown[]) => unknown)(...a);
  return m;
});


const resposta = (data: unknown, id = 'n1') => ({ notification: { request: { identifier: id, content: { data } } } });

beforeEach(() => {
  jest.clearAllMocks();
  mockConstantes.expoConfig = { extra: { eas: { projectId: 'proj-1' } } };
  mockDevice.isDevice = true;
  Platform.OS = 'ios';
  mockN.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
  mockN.requestPermissionsAsync.mockResolvedValue({ granted: true });
  mockN.getExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[abc]', type: 'expo' });
  mockN.addNotificationResponseReceivedListener.mockReturnValue({ remove: jest.fn() });
  mockN.addNotificationReceivedListener.mockReturnValue({ remove: jest.fn() });
  mockN.getLastNotificationResponse.mockReturnValue(null);
  mockRegistar.mockResolvedValue(undefined);
});

describe('destinoDoAviso', () => {
  it.each(['partner_wrote', 'revealed', 'reminder'])('%s → diário', (tipo) => {
    expect(destinoDoAviso({ tipo, dia: '2026-12-07' })).toBe('/(tabs)/diario');
  });
  it('tipo desconhecido → diário', () => {
    expect(destinoDoAviso({ tipo: 'outra_coisa' })).toBe('/(tabs)/diario');
  });
  it('sem dados → diário', () => {
    expect(destinoDoAviso(null)).toBe('/(tabs)/diario');
  });
  it('destino_diario_igual: os tipos antigos ignoram um perguntaId', () => {
    expect(destinoDoAviso({ tipo: 'revealed', dia: '2026-12-07', perguntaId: 'q1' })).toBe('/(tabs)/diario');
  });
  it.each(['partner_answered', 'answers_revealed'])('destino_pergunta: %s com id → a pergunta', (tipo) => {
    expect(destinoDoAviso({ tipo, perguntaId: 'q1' })).toBe('/nos/perguntas/q1');
  });
  it.each(['partner_answered', 'answers_revealed'])('destino_pergunta_sem_id: %s → a lista', (tipo) => {
    expect(destinoDoAviso({ tipo })).toBe('/nos/perguntas');
  });
  it.each(['capsule_ready', 'capsule_opened'])('destino_capsulas: %s → a lista das cápsulas', (tipo) => {
    expect(destinoDoAviso({ tipo })).toBe('/nos/capsulas');
    expect(destinoDoAviso({ tipo, perguntaId: 'q1', dia: '2026-12-07' })).toBe('/nos/capsulas');
  });
});

describe('dadosDoAviso', () => {
  it('lê tipo e dia, ignora o resto (nunca texto do utilizador)', () => {
    expect(dadosDoAviso({ kind: 'revealed', day: '2026-12-06', text: 'segredo' })).toEqual({ tipo: 'revealed', dia: '2026-12-06' });
  });
  it('dia nulo ou ausente fica sem dia', () => {
    expect(dadosDoAviso({ kind: 'reminder', day: null })).toEqual({ tipo: 'reminder' });
  });
  it('dados_le_question_id', () => {
    expect(dadosDoAviso({ kind: 'partner_answered', day: null, question_id: 'q1', body: 'segredo' })).toEqual({ tipo: 'partner_answered', perguntaId: 'q1' });
    expect(dadosDoAviso({ kind: 'answers_revealed', question_id: 7 })).toEqual({ tipo: 'answers_revealed' });
  });
  it('dados estranhos → tipo vazio', () => {
    expect(dadosDoAviso(undefined)).toEqual({ tipo: '' });
    expect(dadosDoAviso({ kind: 3 })).toEqual({ tipo: '' });
  });
});

describe('avisosDisponiveis', () => {
  it('aparelho real com projectId', () => {
    expect(avisosDisponiveis()).toBe(true);
  });
  it('na web, no simulador ou sem projectId (antes do EAS) não', () => {
    Platform.OS = 'web';
    expect(avisosDisponiveis()).toBe(false);
    Platform.OS = 'ios';
    mockDevice.isDevice = false;
    expect(avisosDisponiveis()).toBe(false);
    mockDevice.isDevice = true;
    mockConstantes.expoConfig = { extra: {} };
    expect(avisosDisponiveis()).toBe(false);
  });
});

describe('pedirPermissaoERegistar', () => {
  it('pede, obtém o token com o projectId e regista o dispositivo', async () => {
    await expect(pedirPermissaoERegistar()).resolves.toBe('ok');
    expect(mockN.requestPermissionsAsync).toHaveBeenCalled();
    expect(mockN.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'proj-1' });
    expect(mockRegistar).toHaveBeenCalledWith('ExponentPushToken[abc]', 'ios');
  });

  it('com a permissão já dada não volta a pedir', async () => {
    mockN.getPermissionsAsync.mockResolvedValue({ granted: true });
    await expect(pedirPermissaoERegistar()).resolves.toBe('ok');
    expect(mockN.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('no Android cria o canal antes de pedir', async () => {
    Platform.OS = 'android';
    await expect(pedirPermissaoERegistar()).resolves.toBe('ok');
    expect(mockN.setNotificationChannelAsync).toHaveBeenCalledWith('default', expect.objectContaining({ name: 'Avisos', importance: 3 }));
    expect(mockN.setNotificationChannelAsync.mock.invocationCallOrder[0]).toBeLessThan(mockN.requestPermissionsAsync.mock.invocationCallOrder[0]);
    expect(mockRegistar).toHaveBeenCalledWith('ExponentPushToken[abc]', 'android');
  });

  it('recusado: não pede token nem regista', async () => {
    mockN.requestPermissionsAsync.mockResolvedValue({ granted: false });
    await expect(pedirPermissaoERegistar()).resolves.toBe('recusado');
    expect(mockN.getExpoPushTokenAsync).not.toHaveBeenCalled();
    expect(mockRegistar).not.toHaveBeenCalled();
  });

  it('sem projectId (EAS por configurar) → indisponivel, sem pedir nem lançar erro', async () => {
    mockConstantes.expoConfig = null;
    await expect(pedirPermissaoERegistar()).resolves.toBe('indisponivel');
    expect(mockN.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('na web e no simulador → indisponivel', async () => {
    Platform.OS = 'web';
    await expect(pedirPermissaoERegistar()).resolves.toBe('indisponivel');
    Platform.OS = 'ios';
    mockDevice.isDevice = false;
    await expect(pedirPermissaoERegistar()).resolves.toBe('indisponivel');
    expect(mockN.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('erro ao obter o token ou ao registar → indisponivel, sem lançar', async () => {
    mockN.getExpoPushTokenAsync.mockRejectedValueOnce(new Error('sem rede'));
    await expect(pedirPermissaoERegistar()).resolves.toBe('indisponivel');
    mockRegistar.mockRejectedValueOnce(new Error('sem rede'));
    await expect(pedirPermissaoERegistar()).resolves.toBe('indisponivel');
  });
});

describe('pedirPermissaoERegistar com continuar', () => {
  it('se a sessão terminar antes do token, não regista', async () => {
    await expect(pedirPermissaoERegistar({ continuar: () => false })).resolves.toBe('indisponivel');
    expect(mockN.getExpoPushTokenAsync).not.toHaveBeenCalled();
    expect(mockRegistar).not.toHaveBeenCalled();
  });
  it('se a sessão terminar enquanto se obtém o token, não regista', async () => {
    let n = 0;
    await expect(pedirPermissaoERegistar({ continuar: () => n++ === 0 })).resolves.toBe('indisponivel');
    expect(mockN.getExpoPushTokenAsync).toHaveBeenCalled();
    expect(mockRegistar).not.toHaveBeenCalled();
  });
});

describe('aoTocarAviso', () => {
  it('chama com os dados do aviso tocado e deixa de ouvir', () => {
    const remove = jest.fn();
    mockN.addNotificationResponseReceivedListener.mockReturnValue({ remove });
    const cb = jest.fn();
    const parar = aoTocarAviso(cb);
    const ouvinte = mockN.addNotificationResponseReceivedListener.mock.calls[0][0];
    ouvinte(resposta({ kind: 'partner_wrote', day: '2026-12-07' }));
    expect(cb).toHaveBeenCalledWith({ tipo: 'partner_wrote', dia: '2026-12-07' });
    parar();
    expect(remove).toHaveBeenCalled();
  });

  it('com a app fechada: trata o aviso que a abriu, uma só vez', () => {
    mockN.getLastNotificationResponse.mockReturnValue(resposta({ kind: 'reminder' }, 'frio'));
    const cb = jest.fn();
    aoTocarAviso(cb)();
    aoTocarAviso(cb)();
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledWith({ tipo: 'reminder' });
  });

  it('na web não faz nada', () => {
    Platform.OS = 'web';
    const parar = aoTocarAviso(jest.fn());
    expect(mockN.addNotificationResponseReceivedListener).not.toHaveBeenCalled();
    expect(parar).not.toThrow();
  });
});

describe('aoAtualizarDiario', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('vários pedidos seguidos dão uma só atualização', () => {
    const cb = jest.fn();
    const parar = aoAtualizarDiario(cb);
    pedirAtualizacaoDiario();
    pedirAtualizacaoDiario();
    pedirAtualizacaoDiario();
    expect(cb).not.toHaveBeenCalled();
    jest.advanceTimersByTime(500);
    expect(cb).toHaveBeenCalledTimes(1);
    pedirAtualizacaoDiario();
    jest.advanceTimersByTime(500);
    expect(cb).toHaveBeenCalledTimes(2);
    parar();
    pedirAtualizacaoDiario();
    jest.advanceTimersByTime(500);
    expect(cb).toHaveBeenCalledTimes(2);
  });

  it('chama todos os que estão a ouvir', () => {
    const a = jest.fn();
    const b = jest.fn();
    const pa = aoAtualizarDiario(a);
    const pb = aoAtualizarDiario(b);
    pedirAtualizacaoDiario();
    jest.advanceTimersByTime(500);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    pa();
    pb();
  });
});

describe('ligarAvisos', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('aviso com a app aberta e voltar ao primeiro plano pedem atualização (uma só se vierem juntos)', () => {
    const estados: ((s: string) => void)[] = [];
    const removerEstado = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, f) => {
      estados.push(f as (s: string) => void);
      return { remove: removerEstado } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
    const aoTocar = jest.fn();
    const cb = jest.fn();
    const pararDiario = aoAtualizarDiario(cb);
    const desligar = ligarAvisos({ aoTocar });

    expect(mockN.setNotificationHandler).toHaveBeenCalled();
    const recebido = mockN.addNotificationReceivedListener.mock.calls[0][0];
    recebido({ request: { content: { data: { kind: 'partner_wrote' } } } });
    estados[0]('active');
    jest.advanceTimersByTime(500);
    expect(cb).toHaveBeenCalledTimes(1);

    estados[0]('background');
    jest.advanceTimersByTime(500);
    expect(cb).toHaveBeenCalledTimes(1);

    const tocado = mockN.addNotificationResponseReceivedListener.mock.calls[0][0];
    tocado(resposta({ kind: 'revealed' }, 'n2'));
    expect(aoTocar).toHaveBeenCalledWith({ tipo: 'revealed' });

    desligar();
    expect(removerEstado).toHaveBeenCalled();
    expect(mockN.setNotificationHandler).toHaveBeenLastCalledWith(null);
    pararDiario();
  });

  it('o aviso com a app aberta aparece como faixa, sem som', async () => {
    jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>);
    const desligar = ligarAvisos({ aoTocar: jest.fn() });
    const handler = mockN.setNotificationHandler.mock.calls[0][0];
    await expect(handler.handleNotification({})).resolves.toEqual({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false });
    desligar();
  });

  it('na web só vigia o primeiro plano', () => {
    Platform.OS = 'web';
    jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>);
    const desligar = ligarAvisos({ aoTocar: jest.fn() });
    expect(mockN.setNotificationHandler).not.toHaveBeenCalled();
    expect(AppState.addEventListener).toHaveBeenCalled();
    desligar();
  });
});
