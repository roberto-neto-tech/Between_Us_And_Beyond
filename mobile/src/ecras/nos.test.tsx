// Rotas de app/(tabs)/nos com a `api` falsa (o teste fica fora de app/ para não virar rota).
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import NomeRota from '../../app/(tabs)/nos/nome';
import NosRota from '../../app/(tabs)/nos/index';
import type { Espaco, Perfil } from '../api';
import { nomeDoEspaco } from '../lib/espaco';
import { montar } from '../ui/testUtil';

jest.mock('../api', () => {
  const real = jest.requireActual('../api');
  return {
    ...real,
    api: {
      espacosAnteriores: jest.fn(),
      definirInicioRelacao: jest.fn(),
      atualizarEspaco: jest.fn(),
      enviarIconeEspaco: jest.fn(),
      apagarFotos: jest.fn(),
      urlsFotos: jest.fn(),
    },
  };
});
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
}));

const perfil = (userId: string, nome: string): Perfil => ({ userId, nome, tratamento: 'ele', fuso: 'Europe/Lisbon', lembreteAtivo: true, lembreteHora: '21:00' });
const ESPACO: Espaco = { id: 'e1', codigo: 'K7MQ2P', inicioRelacao: null, fechado: false, plano: 'gratis', nome: null, iconeEmoji: null, iconeCor: null, iconeFoto: null };
const mockEspaco = { espaco: ESPACO as Espaco, eu: perfil('u-roberto', 'Roberto'), par: perfil('u-marina', 'Marina') as Perfil | null, recarregar: jest.fn(async () => {}), erro: null };
jest.mock('../estado/espaco', () => ({ useEspaco: () => mockEspaco }));

const { api } = jest.requireMock('../api') as { api: Record<string, jest.Mock> };

/** AAAA-MM-DD de há `n` dias (na data local). */
function haDias(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockEspaco.espaco = ESPACO;
  mockEspaco.par = perfil('u-marina', 'Marina');
  api.espacosAnteriores.mockResolvedValue([]);
  api.definirInicioRelacao.mockResolvedValue(undefined);
  api.atualizarEspaco.mockImplementation(async (campos: Partial<Espaco>) => ({ ...ESPACO, ...campos }));
  api.urlsFotos.mockResolvedValue({});
});

describe('nomeDoEspaco', () => {
  it('sem nome usa o nome da app', () => {
    expect(nomeDoEspaco({ nome: null })).toBe('Entre Nós e Mais Além');
    expect(nomeDoEspaco({ nome: 'Nosso Caminho' })).toBe('Nosso Caminho');
  });
});

describe('Nós', () => {
  it('com o início há 390 dias mostra "Há 390 dias juntos"', async () => {
    mockEspaco.espaco = { ...ESPACO, inicioRelacao: haDias(390) };
    await montar(<NosRota />);
    expect(screen.getByLabelText('Há 390 dias juntos')).toBeTruthy();
    expect(screen.getByText('390')).toBeTruthy();
    expect(screen.queryByText('Quando começou a vossa história?')).toBeNull();
  });

  it('no próprio dia diz "Começou hoje" (e não "0 dias juntos")', async () => {
    mockEspaco.espaco = { ...ESPACO, inicioRelacao: haDias(0) };
    await montar(<NosRota />);
    expect(screen.getByLabelText('Começou hoje')).toBeTruthy();
    expect(screen.getByText('Começou hoje')).toBeTruthy();
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.queryByText('dias juntos')).toBeNull();
  });

  it('sem início pergunta quando começou e grava a data escrita', async () => {
    await montar(<NosRota />);
    await fireEvent.press(screen.getByRole('button', { name: 'Quando começou a vossa história?' }));
    await fireEvent.changeText(screen.getByLabelText('Data'), '13112025');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar a data' }));
    await waitFor(() => expect(api.definirInicioRelacao).toHaveBeenCalledWith('2025-11-13'));
    expect(mockEspaco.recarregar).toHaveBeenCalled();
  });

  it('sem par mostra o código de convite; com par não', async () => {
    mockEspaco.par = null;
    const r = await montar(<NosRota />);
    expect(screen.getByLabelText('Código: K 7 M Q 2 P')).toBeTruthy();
    await r.unmount();
    mockEspaco.par = perfil('u-marina', 'Marina');
    await montar(<NosRota />);
    expect(screen.queryByLabelText('Código: K 7 M Q 2 P')).toBeNull();
    expect(screen.getByText('Roberto & Marina')).toBeTruthy();
  });

  it('"Espaço anterior" só aparece se houver espaços anteriores', async () => {
    const r = await montar(<NosRota />);
    await waitFor(() => expect(api.espacosAnteriores).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Espaço anterior' })).toBeNull();
    await r.unmount();
    api.espacosAnteriores.mockResolvedValue([{ ...ESPACO, id: 'e0', fechado: true }]);
    await montar(<NosRota />);
    expect(await screen.findByRole('button', { name: 'Espaço anterior' })).toBeTruthy();
  });
});

describe('Nós → nome e ícone', () => {
  it('escolher "Nosso Caminho" e "Guardar" chama atualizarEspaco com esse nome', async () => {
    await montar(<NomeRota />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Nosso Caminho' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.atualizarEspaco).toHaveBeenCalledWith(expect.objectContaining({ nome: 'Nosso Caminho' })));
    expect(mockEspaco.recarregar).toHaveBeenCalled();
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('"Outro…" com 31 caracteres desativa "Guardar"; com 30 volta a ativar', async () => {
    await montar(<NomeRota />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Outro…' }));
    await fireEvent.changeText(screen.getByLabelText('Outro nome'), 'a'.repeat(31));
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Outro nome'), 'a'.repeat(30));
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled();
  });

  it('"Usar o nome da app" grava nome = null', async () => {
    mockEspaco.espaco = { ...ESPACO, nome: 'Só Nosso' };
    await montar(<NomeRota />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Usar o nome da app' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.atualizarEspaco).toHaveBeenCalledWith(expect.objectContaining({ nome: null })));
  });

  it('escolher um emoji e uma cor grava os dois', async () => {
    await montar(<NomeRota />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Emoji 🍷' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Cor lilás' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() =>
      expect(api.atualizarEspaco).toHaveBeenCalledWith(expect.objectContaining({ iconeEmoji: '🍷', iconeCor: 'lilas', iconeFoto: null })),
    );
  });
});
