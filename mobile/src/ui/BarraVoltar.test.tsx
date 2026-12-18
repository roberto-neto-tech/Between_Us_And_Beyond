import { fireEvent, screen } from '@testing-library/react-native';
import { BarraVoltar } from './BarraVoltar';
import { estilo, montar } from './testUtil';

describe('BarraVoltar', () => {
  it('voltar à esquerda (40×40, rótulo), título e ações à direita', async () => {
    const voltar = jest.fn();
    const editar = jest.fn();
    await montar(
      <BarraVoltar rotuloVoltar="Voltar aos momentos" aoVoltar={voltar} titulo="Momentos" acoes={[{ icone: 'editar', rotulo: 'Editar', aoPremir: editar }]} testID="b" />,
    );
    expect(estilo(screen.getByTestId('b').props.style).height).toBe(40);
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar aos momentos' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }));
    expect(voltar).toHaveBeenCalled();
    expect(editar).toHaveBeenCalled();
    expect(screen.getByText('Momentos')).toBeTruthy();
    expect(screen.getByTestId('ic-voltar')).toBeTruthy();
    expect(screen.getByTestId('ic-editar')).toBeTruthy();
  });

  it('ícone de fechar nos formulários', async () => {
    await montar(<BarraVoltar rotuloVoltar="Fechar" aoVoltar={() => {}} icone="fechar" />);
    expect(screen.getByTestId('ic-fechar')).toBeTruthy();
  });
});
