import { View } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import { Cabecalho } from './Cabecalho';
import { estilo, montar } from './testUtil';

describe('Cabecalho', () => {
  it('ícone do espaço desenhado + nome numa linha', async () => {
    await montar(<Cabecalho nome="Between Us and Beyond" />);
    const nome = await screen.findByText('Between Us and Beyond');
    expect(nome.props.numberOfLines).toBe(1);
    const caixa = estilo(screen.getByTestId('ic-espaco').props.style);
    expect(caixa).toMatchObject({ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('ação opcional como BotaoIcone com rótulo', async () => {
    const f = jest.fn();
    await montar(<Cabecalho nome="Nós" acao={{ icone: 'mais', rotulo: 'Escrever', aoPremir: f }} />);
    fireEvent.press(await screen.findByRole('button', { name: 'Escrever' }));
    expect(f).toHaveBeenCalled();
    expect(screen.getByTestId('ic-mais')).toBeTruthy();
  });

  it('altura 40', async () => {
    await montar(<Cabecalho nome="Nós" testID="cab" />);
    expect(estilo((await screen.findByTestId('cab')).props.style).height).toBe(40);
  });
});

describe('Cabecalho com o ícone do espaço', () => {
  it('mostra o ícone dado em vez do coração', async () => {
    await montar(<Cabecalho nome="Nosso Caminho" icone={<View testID="av-espaco" />} />);
    expect(screen.getByTestId('av-espaco')).toBeTruthy();
    expect(screen.queryByTestId('ic-espaco')).toBeNull();
  });
});
