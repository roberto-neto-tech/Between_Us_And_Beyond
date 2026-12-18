import { fireEvent, screen } from '@testing-library/react-native';
import { CampoData } from './CampoData';
import { montar } from './testUtil';

describe('CampoData', () => {
  it('teclado numérico, DD/MM/AAAA e as barras postas sozinhas', async () => {
    const f = jest.fn();
    await montar(<CampoData rotulo="Data" valor="" aoMudar={f} testID="d" />);
    const input = screen.getByLabelText('Data');
    expect(input.props.keyboardType).toBe('number-pad');
    expect(input.props.placeholder).toBe('DD/MM/AAAA');
    await fireEvent.changeText(input, '28112026');
    expect(f).toHaveBeenLastCalledWith('28/11/2026');
  });

  it('mostra o erro', async () => {
    await montar(<CampoData rotulo="Data" valor="31/02/2026" aoMudar={() => {}} erro="Escreve a data assim: 28/11/2026." />);
    expect(screen.getByText('Escreve a data assim: 28/11/2026.')).toBeTruthy();
  });
});
