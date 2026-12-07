import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { EspacoProvider, useEspaco } from './espaco';
import { SessaoProvider, useSessao } from './sessao';

let mockAoMudar: (s: { userId: string } | null) => void = () => {};
jest.mock('../api', () => ({
  api: {
    sessao: jest.fn(),
    aoMudarSessao: jest.fn((cb) => {
      mockAoMudar = cb;
      return () => {};
    }),
    meuEspaco: jest.fn(),
    meuPerfil: jest.fn(),
  },
}));
const { api } = jest.requireMock('../api') as { api: Record<string, jest.Mock> };

function Estado() {
  const s = useSessao();
  const e = useEspaco();
  return <Text testID="estado">{JSON.stringify({ u: s.userId, c: e.carregando, eu: e.eu?.nome ?? null, esp: e.espaco?.codigo ?? null, erro: !!e.erro })}</Text>;
}
const ler = () => JSON.parse(screen.getByTestId('estado').props.children);
const montarEstado = () =>
  render(
    <SessaoProvider>
      <EspacoProvider>
        <Estado />
      </EspacoProvider>
    </SessaoProvider>,
  );

beforeEach(() => jest.clearAllMocks());

describe('SessaoProvider + EspacoProvider', () => {
  it('sem sessão: deixa de carregar e não pede o espaço', async () => {
    api.sessao.mockResolvedValue(null);
    await montarEstado();
    expect(ler()).toEqual({ u: null, c: false, eu: null, esp: null, erro: false });
    expect(api.meuEspaco).not.toHaveBeenCalled();
  });

  it('com sessão e perfil mas sem espaço: eu vem de meuPerfil', async () => {
    api.sessao.mockResolvedValue({ userId: 'u1' });
    api.meuEspaco.mockResolvedValue(null);
    api.meuPerfil.mockResolvedValue({ nome: 'Marina' });
    await montarEstado();
    expect(ler()).toEqual({ u: 'u1', c: false, eu: 'Marina', esp: null, erro: false });
  });

  it('ao entrar, fica a carregar até chegarem os dados da nova sessão', async () => {
    api.sessao.mockResolvedValue(null);
    let resolver: (v: unknown) => void = () => {};
    api.meuEspaco.mockReturnValue(new Promise((r) => (resolver = r)));
    await montarEstado();
    await act(async () => mockAoMudar({ userId: 'u1' }));
    expect(ler()).toMatchObject({ u: 'u1', c: true });
    await act(async () => resolver({ espaco: { codigo: 'K7MQ2P' }, eu: { nome: 'Marina' }, par: null }));
    expect(ler()).toEqual({ u: 'u1', c: false, eu: 'Marina', esp: 'K7MQ2P', erro: false });
  });

  it('erro ao carregar: expõe o erro e não finge que não há perfil', async () => {
    api.sessao.mockResolvedValue({ userId: 'u1' });
    api.meuEspaco.mockRejectedValue(new Error('Network request failed'));
    await montarEstado();
    expect(ler()).toMatchObject({ c: false, erro: true });
  });
});
