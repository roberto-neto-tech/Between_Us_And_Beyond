// Ecrã da rota app/primeira-vez/perfil.tsx, com a `api` falsa.
import { fireEvent, screen } from '@testing-library/react-native';
import PerfilRota from '../../app/primeira-vez/perfil';
import { montar } from '../ui/testUtil';

const mockRecarregar = jest.fn(async () => {});
jest.mock('../api', () => {
  const real = jest.requireActual('../api');
  return { ...real, api: { guardarPerfil: jest.fn() } };
});
jest.mock('../estado/espaco', () => ({ useEspaco: () => ({ recarregar: mockRecarregar }) }));
jest.mock('../lib/datas', () => ({ fusoAparelho: () => 'Europe/Lisbon' }));

const { api } = jest.requireMock('../api') as { api: { guardarPerfil: jest.Mock } };

beforeEach(() => jest.clearAllMocks());

describe('primeira vez: perfil', () => {
  it('sem nome nem tratamento mostra os dois erros e não guarda', async () => {
    await montar(<PerfilRota />);
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Escreve o teu nome.')).toBeTruthy();
    expect(screen.getByText('Escolhe uma das opções.')).toBeTruthy();
    expect(api.guardarPerfil).not.toHaveBeenCalled();
  });

  it('guarda nome (sem espaços), tratamento e fuso, e recarrega', async () => {
    api.guardarPerfil.mockResolvedValue({});
    await montar(<PerfilRota />);
    await fireEvent.changeText(screen.getByLabelText('Como te chamas?'), '  Marina ');
    await fireEvent.press(screen.getByRole('radio', { name: 'Ela' }));
    expect(screen.getByText('O teu par vai ler: «O que amaste hoje na Marina?»')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
    expect(api.guardarPerfil).toHaveBeenCalledWith('Marina', 'ela', 'Europe/Lisbon');
    expect(mockRecarregar).toHaveBeenCalledTimes(1);
  });
});
