import { fireEvent, screen } from '@testing-library/react-native';
import { CampoHora } from './CampoHora';
import { montar } from './testUtil';

describe('CampoHora', () => {
  it('põe os dois pontos sozinho', async () => {
    const f = jest.fn();
    await montar(<CampoHora rotulo="Hora" valor="" aoMudar={f} />);
    fireEvent.changeText(screen.getByLabelText('Hora'), '2130');
    expect(f).toHaveBeenCalledWith('21:30');
  });
});
