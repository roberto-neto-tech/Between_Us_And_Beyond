import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { Pergunta, RespostaPergunta } from '../api';
import { ErroApp } from '../api';
import { usePerguntas } from './usePerguntas';

jest.mock('../api', () => {
  const real = jest.requireActual('../api');
  return {
    ...real,
    api: { perguntas: jest.fn(), respostasPerguntas: jest.fn(), responderPergunta: jest.fn(), criarPergunta: jest.fn(), apagarPergunta: jest.fn() },
  };
});
const mockOuvintes = new Set<() => void>();
jest.mock('../lib/avisos', () => ({
  aoAtualizarDiario: (cb: () => void) => {
    mockOuvintes.add(cb);
    return () => mockOuvintes.delete(cb);
  },
}));
// Como no aparelho: o efeito de foco corre ao montar (o ecrã nasce com foco).
let mockFocos: (() => void)[] = [];
jest.mock('expo-router', () => ({
  useFocusEffect: (cb: () => void) => {
    const { useEffect } = jest.requireActual('react');
    useEffect(() => {
      mockFocos.push(cb);
      cb();
    }, [cb]);
  },
}));

const { api } = jest.requireMock('../api') as { api: Record<string, jest.Mock> };

const P1: Pergunta = { id: 'q1', baralho: 'divertidas', texto: 'Qual é a tua mania mais engraçada?', posicao: 1, publicarEm: null, autorId: null, criadaEm: '2026-12-01T09:00:00.000Z' };
const R1: RespostaPergunta = { perguntaId: 'q1', baralho: 'divertidas', pergunta: P1.texto, ativa: true, minha: null, minhaEm: null, parRespondeu: true, parResposta: null, parEm: null };

beforeEach(() => {
  jest.clearAllMocks();
  mockOuvintes.clear();
  mockFocos = [];
  api.perguntas.mockResolvedValue([P1]);
  api.respostasPerguntas.mockResolvedValue([R1]);
  api.responderPergunta.mockResolvedValue(undefined);
  api.apagarPergunta.mockResolvedValue(undefined);
});

describe('usePerguntas', () => {
  it('carrega as perguntas e as respostas (por pergunta), uma vez ao abrir', async () => {
    const { result } = await renderHook(() => usePerguntas());
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    expect(result.current.perguntas).toEqual([P1]);
    expect(result.current.respostas.get('q1')).toEqual(R1);
    expect(result.current.erro).toBeNull();
    expect(api.perguntas).toHaveBeenCalledTimes(1);
  });

  it('nao_guarda_em_disco', async () => {
    const guardar = jest.spyOn(AsyncStorage, 'setItem');
    const juntar = jest.spyOn(AsyncStorage, 'multiSet');
    api.respostasPerguntas.mockResolvedValueOnce([R1]).mockResolvedValue([{ ...R1, minha: 'a minha', parResposta: 'segredo' }]);
    const { result } = await renderHook(() => usePerguntas());
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    await act(() => result.current.responder('q1', '  a minha  '));
    expect(api.responderPergunta).toHaveBeenCalledWith('q1', 'a minha');
    expect(result.current.respostas.get('q1')?.parResposta).toBe('segredo');
    expect(guardar).not.toHaveBeenCalled();
    expect(juntar).not.toHaveBeenCalled();
  });

  it('volta a carregar quando o ecrã ganha foco outra vez e quando chega um aviso', async () => {
    const { result } = await renderHook(() => usePerguntas());
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    await act(async () => mockFocos[mockFocos.length - 1]());
    await waitFor(() => expect(api.perguntas).toHaveBeenCalledTimes(2));
    await act(async () => mockOuvintes.forEach((cb) => cb()));
    await waitFor(() => expect(api.perguntas).toHaveBeenCalledTimes(3));
  });

  it('erro de rede ao carregar: diz o que fazer e guarda o que já tinha', async () => {
    const { result } = await renderHook(() => usePerguntas());
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    api.perguntas.mockRejectedValue(new TypeError('Network request failed'));
    await act(() => result.current.recarregar());
    expect(result.current.erro).toBe('Sem ligação. Tenta outra vez quando tiveres rede.');
    expect(result.current.perguntas).toEqual([P1]);
  });

  it('responder falha: rejeita e não recarrega', async () => {
    api.responderPergunta.mockRejectedValue(new TypeError('Network request failed'));
    const { result } = await renderHook(() => usePerguntas());
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    await expect(act(() => result.current.responder('q1', 'x'))).rejects.toThrow('Network request failed');
    expect(api.perguntas).toHaveBeenCalledTimes(1);
  });

  it('criar junta a pergunta nova; apagar tira-a', async () => {
    const nova: Pergunta = { id: 'n1', baralho: 'nossas', texto: 'Onde jantamos sexta?', posicao: 0, publicarEm: null, autorId: 'u1', criadaEm: '2026-12-18T10:00:00.000Z' };
    api.criarPergunta.mockResolvedValue(nova);
    const { result } = await renderHook(() => usePerguntas());
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    await act(() => result.current.criar('Onde jantamos sexta?'));
    expect(api.criarPergunta).toHaveBeenCalledWith('Onde jantamos sexta?');
    expect(result.current.perguntas.map((x) => x.id)).toEqual(['q1', 'n1']);
    await act(() => result.current.apagar('n1'));
    expect(api.apagarPergunta).toHaveBeenCalledWith('n1');
    expect(result.current.perguntas.map((x) => x.id)).toEqual(['q1']);
  });

  it('apagar uma pergunta que já tem respostas: rejeita e volta a carregar', async () => {
    api.apagarPergunta.mockRejectedValue(new ErroApp('pergunta_com_respostas'));
    const { result } = await renderHook(() => usePerguntas());
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    await expect(act(() => result.current.apagar('q1'))).rejects.toThrow();
    await waitFor(() => expect(api.perguntas).toHaveBeenCalledTimes(2));
  });
});
