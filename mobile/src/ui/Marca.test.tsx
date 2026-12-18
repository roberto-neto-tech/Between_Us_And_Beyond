import { screen } from '@testing-library/react-native';
import { Marca } from './Marca';
import { estilo, montar } from './testUtil';

describe('Marca', () => {
  it('caixa 72 com o ícone centrado pela caixa (flex)', async () => {
    await montar(<Marca />);
    const s = estilo(screen.getByTestId('ic-marca').props.style);
    expect(s).toMatchObject({ width: 72, height: 72, borderRadius: 22, alignItems: 'center', justifyContent: 'center' });
  });
});
