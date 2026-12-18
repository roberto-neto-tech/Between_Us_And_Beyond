import { screen } from '@testing-library/react-native';
import { razao } from '../tema';
import { Chip } from './Chip';
import { estilo, montar } from './testUtil';

describe('Chip', () => {
  it('altura 24 e texto', async () => {
    await montar(<Chip texto="Às cegas" testID="c" />);
    expect(await screen.findByText('Às cegas')).toBeTruthy();
    const s = estilo(screen.getByTestId('c').props.style);
    expect(s.height).toBe(24);
    expect(s.alignItems).toBe('center');
  });

  it.each(['linho', 'lilas', 'salvia'])('%s: contraste do texto >= 4,5', async (id) => {
    await montar(<Chip texto="Revelado" testID="c" />, id);
    const fundo = estilo((await screen.findByTestId('c')).props.style).backgroundColor as string;
    const cor = estilo(screen.getByText('Revelado').props.style).color as string;
    expect(razao(cor, fundo)).toBeGreaterThanOrEqual(4.5);
  });
});
