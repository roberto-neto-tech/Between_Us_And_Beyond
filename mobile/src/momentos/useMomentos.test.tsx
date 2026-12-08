import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { Momento } from '../api';
import { ErroEnvioFotos, erroAoGuardar, useEstadoMomentos } from './useMomentos';

jest.mock('../api', () => {
  const real = jest.requireActual('../api');
  return {
    ...real,
    api: {
      momentos: jest.fn(),
      guardarMomento: jest.fn(),
      apagarMomento: jest.fn(),
      enviarFoto: jest.fn(),
      apagarFotos: jest.fn(),
      urlsFotos: jest.fn(),
    },
  };
});
jest.mock('../lib/avisos', () => ({ aoAtualizarDiario: () => () => {} }));

type Mock = jest.Mock;
const { api } = jest.requireMock('../api') as { api: Record<string, Mock> };

const momento = (x: Partial<Momento>): Momento => ({
  id: 'm1',
  autorId: 'u1',
  titulo: 'Jantar',
  dia: '2026-11-28',
  categoria: null,
  local: null,
  texto: null,
  fotos: [],
  extra: {},
  ...x,
});
const dados = { titulo: 'Praia', dia: '2026-12-01', categoria: 'Passeio', local: null, texto: null };

beforeEach(() => {
  jest.clearAllMocks();
  api.momentos.mockResolvedValue([momento({ fotos: ['e/u1/a.jpg', 'e/u1/b.jpg'], extra: { legado: 1 } })]);
  api.urlsFotos.mockImplementation(async (cs: string[]) => Object.fromEntries(cs.map((c) => [c, `https://x/${c}`])));
  api.apagarFotos.mockResolvedValue(undefined);
  api.apagarMomento.mockResolvedValue(undefined);
  let n = 0;
  api.enviarFoto.mockImplementation(async () => `e/u1/novo${++n}.jpg`);
  api.guardarMomento.mockImplementation(async ({ id, ...m }) => momento({ ...m, id: id ?? 'm2' }));
});

async function montar() {
  const r = await renderHook(() => useEstadoMomentos('e'));
  await waitFor(() => expect(r.result.current.primeiraCarga).toBe(false));
  return r;
}

describe('useEstadoMomentos', () => {
  it('carrega a lista e pede o URL da 1.ª foto de cada momento', async () => {
    const { result } = await montar();
    expect(result.current.momentos).toHaveLength(1);
    expect(api.momentos).toHaveBeenCalledWith('e');
    expect(api.urlsFotos).toHaveBeenCalledWith(['e/u1/a.jpg']);
    await waitFor(() => expect(result.current.urls['e/u1/a.jpg']).toBe('https://x/e/u1/a.jpg'));
  });

  it('erro ao carregar fica em texto para mostrar', async () => {
    api.momentos.mockRejectedValue(new TypeError('Network request failed'));
    const { result } = await montar();
    expect(result.current.erro).toBe('Sem ligação. Tenta outra vez quando tiveres rede.');
  });

  it('novo: envia as fotos novas (com a largura) e grava os caminhos pela ordem do editor', async () => {
    const { result } = await montar();
    const progresso: string[] = [];
    await act(async () => {
      await result.current.guardar(
        {
          ...dados,
          fotos: [
            { chave: '1', tipo: 'nova', uri: 'file:///1.heic', largura: 4032 },
            { chave: '2', tipo: 'nova', uri: 'file:///2.jpg', largura: 1200 },
          ],
        },
        (i, n) => progresso.push(`${i}/${n}`),
      );
    });
    expect(api.enviarFoto).toHaveBeenNthCalledWith(1, 'file:///1.heic', 4032);
    expect(api.enviarFoto).toHaveBeenNthCalledWith(2, 'file:///2.jpg', 1200);
    expect(progresso).toEqual(['1/2', '2/2']);
    expect(api.guardarMomento).toHaveBeenCalledWith({ id: undefined, ...dados, fotos: ['e/u1/novo1.jpg', 'e/u1/novo2.jpg'], extra: {} });
    // O novo (1 dez) fica antes do que já havia (28 nov).
    expect(result.current.momentos.map((m) => m.id)).toEqual(['m2', 'm1']);
  });

  it('se guardarMomento falhar, apaga as fotos novas e relança o erro', async () => {
    const { result } = await montar();
    const erro = new Error('falhou');
    api.guardarMomento.mockRejectedValue(erro);
    await act(async () => {
      await expect(result.current.guardar({ ...dados, fotos: [{ chave: '1', tipo: 'nova', uri: 'file:///1.jpg' }] })).rejects.toBe(erro);
    });
    expect(api.apagarFotos).toHaveBeenCalledWith(['e/u1/novo1.jpg']);
    expect(result.current.momentos).toHaveLength(1);
  });

  it('se o envio de uma foto falhar, não grava nada e o erro diz que as fotos não foram enviadas', async () => {
    const { result } = await montar();
    api.enviarFoto.mockResolvedValueOnce('e/u1/novo1.jpg').mockRejectedValueOnce(new TypeError('Network request failed'));
    let apanhado: unknown;
    await act(async () => {
      await result.current
        .guardar({
          ...dados,
          fotos: [
            { chave: '1', tipo: 'nova', uri: 'file:///1.jpg' },
            { chave: '2', tipo: 'nova', uri: 'file:///2.jpg' },
          ],
        })
        .catch((e: unknown) => (apanhado = e));
    });
    expect(apanhado).toBeInstanceOf(ErroEnvioFotos);
    expect(erroAoGuardar(apanhado)).toBe('As fotos não foram enviadas e nada ficou guardado. Confirma a ligação e tenta outra vez.');
    expect(api.apagarFotos).toHaveBeenCalledWith(['e/u1/novo1.jpg']);
    expect(api.guardarMomento).not.toHaveBeenCalled();
  });

  it('editar: mantém as guardadas, junta as novas, guarda o extra e apaga as que se tiraram', async () => {
    const { result } = await montar();
    await act(async () => {
      await result.current.guardar({
        id: 'm1',
        ...dados,
        fotos: [
          { chave: 'b', tipo: 'guardada', caminho: 'e/u1/b.jpg' },
          { chave: 'n', tipo: 'nova', uri: 'file:///n.jpg' },
        ],
      });
    });
    expect(api.guardarMomento).toHaveBeenCalledWith({ id: 'm1', ...dados, fotos: ['e/u1/b.jpg', 'e/u1/novo1.jpg'], extra: { legado: 1 } });
    expect(api.apagarFotos).toHaveBeenCalledWith(['e/u1/a.jpg']);
    expect(result.current.momentos).toHaveLength(1);
    expect(result.current.momentos[0].titulo).toBe('Praia');
  });

  it('apagar: tira da lista e apaga as fotos depois do momento', async () => {
    const { result } = await montar();
    await act(async () => {
      await result.current.apagar('m1');
    });
    expect(api.apagarMomento).toHaveBeenCalledWith('m1');
    expect(api.apagarFotos).toHaveBeenCalledWith(['e/u1/a.jpg', 'e/u1/b.jpg']);
    expect(result.current.momentos).toEqual([]);
  });

  it('apagar que falha não mexe na lista nem nas fotos', async () => {
    const { result } = await montar();
    api.apagarMomento.mockRejectedValue(new Error('nao_autorizado'));
    await act(async () => {
      await expect(result.current.apagar('m1')).rejects.toThrow('nao_autorizado');
    });
    expect(api.apagarFotos).not.toHaveBeenCalled();
    expect(result.current.momentos).toHaveLength(1);
  });
});
