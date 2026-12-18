import { fireEvent, screen } from '@testing-library/react-native';
import { CampoHora, CampoHoraTexto, campoDaHora, horaDoCampo } from './CampoHora';
import { escolherHora, montar } from './testUtil';

describe('CampoHoraTexto (web)', () => {
  it('põe os dois pontos sozinho', async () => {
    const f = jest.fn();
    await montar(<CampoHoraTexto rotulo="Hora" valor="" aoMudar={f} />);
    fireEvent.changeText(screen.getByLabelText('Hora'), '2130');
    expect(f).toHaveBeenCalledWith('21:30');
  });
});

describe('CampoHora (nativo)', () => {
  it('roda de horas com a hora do campo, sem teclado; escolher devolve HH:MM', async () => {
    const f = jest.fn();
    await montar(<CampoHora rotulo="Hora" valor="07:05" aoMudar={f} />);
    const roda = screen.getByLabelText('Hora');
    expect(campoDaHora(new Date(roda.props.date))).toBe('07:05');
    expect(screen.queryByPlaceholderText('21:00')).toBeNull();
    await escolherHora('Hora', '22:45');
    expect(f).toHaveBeenCalledWith('22:45');
  });
});

describe('horaDoCampo / campoDaHora', () => {
  it('ida e volta; sem hora válida, as 21:00', () => {
    expect(campoDaHora(horaDoCampo('08:30'))).toBe('08:30');
    expect(campoDaHora(horaDoCampo(''))).toBe('21:00');
    expect(campoDaHora(horaDoCampo('25:00'))).toBe('21:00');
  });
});
