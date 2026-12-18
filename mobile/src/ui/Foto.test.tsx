import { fireEvent, screen } from '@testing-library/react-native';
import { Foto } from './Foto';
import { estilo, montar } from './testUtil';

describe('Foto', () => {
  it('enche a caixa (cover) com a proporção pedida e os cantos do cartão', async () => {
    await montar(<Foto fonte={{ uri: 'https://x/1.jpg' }} proporcao={2} rotulo="Foto 1 de 3" testID="f" />);
    const caixa = screen.getByTestId('f');
    expect(estilo(caixa.props.style)).toMatchObject({ aspectRatio: 2, borderRadius: 16, overflow: 'hidden' });
    expect(screen.getByTestId('foto-imagem').props.resizeMode).toBe('cover');
    expect(screen.getByRole('image', { name: 'Foto 1 de 3' })).toBeTruthy();
  });

  it('sem fonte, só o gradiente das fotos do tema', async () => {
    await montar(<Foto fonte={null} proporcao={1} raio={0} testID="f" />);
    expect(screen.queryByTestId('foto-imagem')).toBeNull();
    expect(screen.getByTestId('foto-fundo')).toBeTruthy();
    expect(estilo(screen.getByTestId('f').props.style).borderRadius).toBe(0);
  });

  it('se a imagem falhar, fica o gradiente', async () => {
    await montar(<Foto fonte={{ uri: 'https://x/estragada.jpg' }} proporcao={1} />);
    await fireEvent(screen.getByTestId('foto-imagem'), 'error');
    expect(screen.queryByTestId('foto-imagem')).toBeNull();
  });

  it('sem rótulo é decorativa', async () => {
    await montar(<Foto fonte={null} proporcao={1} />);
    expect(screen.queryByRole('image')).toBeNull();
  });
});
