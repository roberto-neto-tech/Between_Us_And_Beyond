import { fireEvent, screen } from '@testing-library/react-native';
import { Miniatura, MiniaturaAdicionar } from './Miniatura';
import { estilo, montar } from './testUtil';

describe('Miniatura', () => {
  it('foto quadrada com o botão de remover (alvo 44, círculo 28 com o ícone ao centro)', async () => {
    const tirar = jest.fn();
    await montar(<Miniatura fonte={null} rotulo="Foto 2 de 5" aoRemover={tirar} rotuloRemover="Remover a foto 2" />);
    const b = screen.getByRole('button', { name: 'Remover a foto 2' });
    expect(estilo(b.props.style)).toMatchObject({ width: 44, height: 44, position: 'absolute', top: 0, right: 0 });
    expect(estilo(screen.getByTestId('ic-remover').props.style)).toMatchObject({ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' });
    await fireEvent.press(b);
    expect(tirar).toHaveBeenCalled();
    expect(screen.getByRole('image', { name: 'Foto 2 de 5' })).toBeTruthy();
  });

  it('sem aoRemover não há botão', async () => {
    await montar(<Miniatura fonte={null} rotulo="Foto 1 de 1" />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('MiniaturaAdicionar', () => {
  it('quadrado tocável com o ícone de foto e o título', async () => {
    const f = jest.fn();
    await montar(<MiniaturaAdicionar titulo="Adicionar" rotulo="Adicionar fotos" aoPremir={f} testID="a" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar fotos' }));
    expect(f).toHaveBeenCalled();
    expect(screen.getByText('Adicionar')).toBeTruthy();
    expect(screen.getByTestId('ic-adicionar-foto')).toBeTruthy();
  });
});
