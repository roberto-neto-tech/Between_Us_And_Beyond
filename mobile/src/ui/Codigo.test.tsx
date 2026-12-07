import { screen } from '@testing-library/react-native';
import { Codigo } from './Codigo';
import { estilo, montar } from './testUtil';

describe('Codigo', () => {
  it('uma caixa por caráter, centrada pela caixa, e lido como um todo', async () => {
    await montar(<Codigo codigo="ABC234" />);
    expect(screen.getByLabelText('Código: A B C 2 3 4')).toBeTruthy();
    for (let i = 0; i < 6; i++) {
      const s = estilo(screen.getByTestId(`codigo-${i}`).props.style);
      expect(s.alignItems).toBe('center');
      expect(s.justifyContent).toBe('center');
    }
    expect(screen.getByText('A')).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
  });
});
