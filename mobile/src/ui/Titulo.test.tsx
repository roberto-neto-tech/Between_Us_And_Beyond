import { screen } from '@testing-library/react-native';
import { Titulo } from './Titulo';
import { estilo, montar } from './testUtil';

describe('Titulo', () => {
  it('título 28 como cabeçalho acessível e subtítulo', async () => {
    await montar(<Titulo titulo="Diário a dois" subtitulo="128 dias escritos juntos" />);
    const t = await screen.findByRole('header');
    expect(estilo(t.props.style).fontSize).toBe(28);
    expect(screen.getByText('128 dias escritos juntos')).toBeTruthy();
  });

  it('sem subtítulo', async () => {
    await montar(<Titulo titulo="Momentos" />);
    expect(await screen.findByText('Momentos')).toBeTruthy();
  });

  it('centrado: título e subtítulo ao centro', async () => {
    await montar(<Titulo titulo="Between Us" subtitulo="O vosso espaço a dois." centrado />);
    expect(estilo((await screen.findByRole('header')).props.style).textAlign).toBe('center');
    expect(estilo(screen.getByText('O vosso espaço a dois.').props.style).textAlign).toBe('center');
  });
});
