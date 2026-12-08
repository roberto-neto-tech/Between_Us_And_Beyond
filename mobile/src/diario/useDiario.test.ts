import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { DiaDiario } from '../api';
import { hojeLocal } from '../lib/datas';
import { useDiario } from './useDiario';

jest.mock('../api', () => {
  const real = jest.requireActual('../api');
  return { ...real, api: { diasDiario: jest.fn(), escreverDiario: jest.fn(), diasJuntos: jest.fn() } };
});
jest.mock('../estado/sessao', () => ({ useSessao: () => ({ userId: 'u1', carregando: false }) }));
const mockOuvintes = new Set<() => void>();
jest.mock('../lib/avisos', () => ({
  aoAtualizarDiario: (cb: () => void) => {
    mockOuvintes.add(cb);
    return () => mockOuvintes.delete(cb);
  },
}));

const { api } = jest.requireMock('../api') as { api: { diasDiario: jest.Mock; escreverDiario: jest.Mock; diasJuntos: jest.Mock } };

const dia = (d: string, x: Partial<DiaDiario> = {}): DiaDiario => ({ dia: d, meuTexto: 'a', parEscreveu: true, parTexto: 'b', parApagado: false, ...x });

/** AAAA-MM-DD de há `n` dias (data local). */
function atras(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockOuvintes.clear();
  api.diasJuntos.mockResolvedValue(12);
});

describe('useDiario', () => {
  it('lista devolvida sem hoje → hoje no topo, vazio', async () => {
    api.diasDiario.mockResolvedValue([dia(atras(1)), dia(atras(2))]);
    const { result } = await renderHook(() => useDiario('e1'));
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    expect(result.current.dias[0]).toEqual({ dia: hojeLocal(), meuTexto: null, parEscreveu: false, parTexto: null, parApagado: false });
    expect(result.current.dias).toHaveLength(3);
    expect(result.current.diasJuntos).toBe(12);
    expect(api.diasDiario).toHaveBeenCalledWith({ espacoId: 'e1', antes: undefined, procura: undefined });
  });

  it('com hoje na lista não o repete', async () => {
    api.diasDiario.mockResolvedValue([dia(hojeLocal()), dia(atras(1))]);
    const { result } = await renderHook(() => useDiario('e1'));
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    expect(result.current.dias.map((d) => d.dia)).toEqual([hojeLocal(), atras(1)]);
    expect(result.current.dias[0].meuTexto).toBe('a');
  });

  it('erro ao carregar: hoje continua lá e o erro vem traduzido', async () => {
    api.diasDiario.mockRejectedValue(new TypeError('Network request failed'));
    const { result } = await renderHook(() => useDiario('e1'));
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    expect(result.current.erro).toBe('Sem ligação. Tenta outra vez quando tiveres rede.');
    expect(result.current.dias.map((d) => d.dia)).toEqual([hojeLocal()]);
  });

  it('carregarMais pede os dias antes do último (página cheia de 40)', async () => {
    const pagina = Array.from({ length: 40 }, (_, i) => dia(atras(i + 1)));
    api.diasDiario.mockResolvedValueOnce(pagina).mockResolvedValueOnce([dia(atras(41))]);
    const { result } = await renderHook(() => useDiario('e1'));
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    await act(() => result.current.carregarMais());
    expect(api.diasDiario).toHaveBeenLastCalledWith({ espacoId: 'e1', antes: atras(40), procura: undefined });
    expect(result.current.dias).toHaveLength(42);
    // Página curta: não há mais.
    await act(() => result.current.carregarMais());
    expect(api.diasDiario).toHaveBeenCalledTimes(2);
  });

  it('página curta: carregarMais não pede nada', async () => {
    api.diasDiario.mockResolvedValue([dia(atras(1))]);
    const { result } = await renderHook(() => useDiario('e1'));
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    await act(() => result.current.carregarMais());
    expect(api.diasDiario).toHaveBeenCalledTimes(1);
  });

  it('procurar pede à api com a procura e não junta hoje; vazio volta à lista', async () => {
    api.diasDiario.mockResolvedValueOnce([dia(atras(1))]).mockResolvedValueOnce([dia(atras(5), { meuTexto: 'riso' })]).mockResolvedValueOnce([dia(atras(1))]);
    const { result } = await renderHook(() => useDiario('e1'));
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    await act(() => result.current.procurar('riso'));
    expect(api.diasDiario).toHaveBeenLastCalledWith({ espacoId: 'e1', antes: undefined, procura: 'riso' });
    expect(result.current.dias.map((d) => d.dia)).toEqual([atras(5)]);
    expect(result.current.procura).toBe('riso');
    await act(() => result.current.procurar('  '));
    expect(api.diasDiario).toHaveBeenLastCalledWith({ espacoId: 'e1', antes: undefined, procura: undefined });
    expect(result.current.dias.map((d) => d.dia)).toEqual([hojeLocal(), atras(1)]);
  });

  it('uma resposta antiga (procura anterior) não substitui a mais recente', async () => {
    let soltar: (v: DiaDiario[]) => void = () => {};
    api.diasDiario
      .mockResolvedValueOnce([])
      .mockImplementationOnce(() => new Promise((ok) => (soltar = ok)))
      .mockResolvedValueOnce([dia(atras(3), { meuTexto: 'novo' })]);
    const { result } = await renderHook(() => useDiario('e1'));
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    let lenta: Promise<void> = Promise.resolve();
    await act(async () => {
      lenta = result.current.procurar('ve');
    });
    await act(() => result.current.procurar('velho'));
    await act(async () => {
      soltar([dia(atras(9))]);
      await lenta;
    });
    expect(result.current.dias.map((d) => d.dia)).toEqual([atras(3)]);
  });

  it('escrever chama a api com o texto aparado e recarrega', async () => {
    api.diasDiario.mockResolvedValueOnce([]).mockResolvedValueOnce([dia(hojeLocal(), { meuTexto: 'olá', parTexto: 'b' })]);
    api.escreverDiario.mockResolvedValue(undefined);
    const { result } = await renderHook(() => useDiario('e1'));
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    await act(() => result.current.escrever(hojeLocal(), '  olá  '));
    expect(api.escreverDiario).toHaveBeenCalledWith(hojeLocal(), 'olá');
    expect(result.current.dias[0]).toMatchObject({ meuTexto: 'olá', parTexto: 'b' });
  });

  it('escrever que falha rejeita e não muda a lista', async () => {
    api.diasDiario.mockResolvedValue([]);
    api.escreverDiario.mockRejectedValue(new TypeError('Network request failed'));
    const { result } = await renderHook(() => useDiario('e1'));
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    await expect(act(() => result.current.escrever(hojeLocal(), 'olá'))).rejects.toThrow('Network request failed');
    expect(result.current.dias[0].meuTexto).toBeNull();
  });

  it('um aviso (ou voltar à app) recarrega o diário', async () => {
    api.diasDiario.mockResolvedValue([]);
    const { result } = await renderHook(() => useDiario('e1'));
    await waitFor(() => expect(result.current.aCarregar).toBe(false));
    expect(mockOuvintes.size).toBe(1);
    await act(async () => {
      for (const cb of mockOuvintes) cb();
    });
    await waitFor(() => expect(api.diasDiario).toHaveBeenCalledTimes(2));
  });
});
