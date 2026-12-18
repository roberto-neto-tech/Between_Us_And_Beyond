import { fireEvent, screen } from '@testing-library/react-native';
import { PARAMETROS_PADRAO } from '../estado/parametros';
import { montar } from '../ui/testUtil';
import { Parametros } from './Parametros';

describe('Parâmetros', () => {
  it('um grupo por área com parâmetros: Momentos (Diário e Nós ainda sem nenhum)', async () => {
    await montar(<Parametros parametros={PARAMETROS_PADRAO} aoMudar={() => {}} aoVoltar={() => {}} />);
    expect(screen.getByRole('header', { name: 'Momentos' })).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'Diário' })).toBeNull();
    expect(screen.getByText('Fotos em slide')).toBeTruthy();
    // Com os slides desligados, o tempo não aparece.
    expect(screen.queryByText('Tempo de cada foto')).toBeNull();
  });

  it('ligar os slides e escolher os segundos', async () => {
    const aoMudar = jest.fn();
    await montar(<Parametros parametros={PARAMETROS_PADRAO} aoMudar={aoMudar} aoVoltar={() => {}} />);
    await fireEvent.press(screen.getByTestId('param-slides'));
    expect(aoMudar).toHaveBeenLastCalledWith({ momentosSlides: true });

    await montar(<Parametros parametros={{ momentosSlides: true, momentosSlidesSegundos: 5 }} aoMudar={aoMudar} aoVoltar={() => {}} />);
    expect(screen.getByText('Tempo de cada foto')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: '8 s' }));
    expect(aoMudar).toHaveBeenLastCalledWith({ momentosSlidesSegundos: 8 });
  });
});
