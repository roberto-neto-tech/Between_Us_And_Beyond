// Ecrã da rota app/primeira-vez/espaco.tsx, com a `api` falsa (o teste fica fora de app/ para não virar rota).
import { fireEvent, screen } from '@testing-library/react-native';
import { Share } from 'react-native';
import EspacoRota from '../../app/primeira-vez/espaco';
import { ErroApp } from '../api';
import { montar } from '../ui/testUtil';

const mockRecarregar = jest.fn(async () => {});

jest.mock('../api', () => {
  const real = jest.requireActual('../api');
  return { ...real, api: { criarEspaco: jest.fn(), entrarEspaco: jest.fn() } };
});
jest.mock('../estado/espaco', () => ({ useEspaco: () => ({ recarregar: mockRecarregar }) }));

const { api } = jest.requireMock('../api') as { api: { criarEspaco: jest.Mock; entrarEspaco: jest.Mock } };

beforeEach(() => {
  jest.clearAllMocks();
});

describe('primeira vez: espaço', () => {
  it('"Tenho um código" com o espaço cheio mostra o erro', async () => {
    api.entrarEspaco.mockRejectedValue(new ErroApp('espaco_cheio'));
    await montar(<EspacoRota />);
    await fireEvent.press(screen.getByRole('button', { name: 'Tenho um código' }));
    await fireEvent.changeText(screen.getByLabelText('Código do teu par'), 'ab c2 34');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('Esse espaço já tem duas pessoas.')).toBeTruthy();
    expect(api.entrarEspaco).toHaveBeenCalledWith('ABC234');
    expect(mockRecarregar).not.toHaveBeenCalled();
  });

  it('"Tenho um código" que dá certo recarrega o espaço', async () => {
    api.entrarEspaco.mockResolvedValue({ id: 'e1', codigo: 'ABC234' });
    await montar(<EspacoRota />);
    await fireEvent.press(screen.getByRole('button', { name: 'Tenho um código' }));
    await fireEvent.changeText(screen.getByLabelText('Código do teu par'), 'abc234');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(mockRecarregar).toHaveBeenCalledTimes(1);
  });

  it('código incompleto não chama a api', async () => {
    await montar(<EspacoRota />);
    await fireEvent.press(screen.getByRole('button', { name: 'Tenho um código' }));
    await fireEvent.changeText(screen.getByLabelText('Código do teu par'), 'abc');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByText('O código tem 6 letras e números. Confirma com o teu par.')).toBeTruthy();
    expect(api.entrarEspaco).not.toHaveBeenCalled();
  });

  it('"Criar o nosso espaço" mostra o código devolvido e partilha-o', async () => {
    api.criarEspaco.mockResolvedValue({ id: 'e1', codigo: 'K7MQ2P' });
    const partilhar = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await montar(<EspacoRota />);
    await fireEvent.press(screen.getByRole('button', { name: 'Criar o nosso espaço' }));
    expect(await screen.findByLabelText('Código: K 7 M Q 2 P')).toBeTruthy();
    // Ainda não recarrega: senão a app saltava para o diário antes de o código ser enviado.
    expect(mockRecarregar).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar ao meu par' }));
    expect(partilhar).toHaveBeenCalledWith({ message: 'Entra no nosso espaço na app Entre Nós e Mais Além com o código K7MQ2P' });
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar sem esperar' }));
    expect(mockRecarregar).toHaveBeenCalledTimes(1);
  });
});
