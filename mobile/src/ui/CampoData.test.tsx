import { fireEvent, screen } from '@testing-library/react-native';
import { campoDaData, CampoData, CampoDataTexto, dataDoCampo } from './CampoData';
import { montar } from './testUtil';

describe('CampoDataTexto (web)', () => {
  it('teclado numérico, DD/MM/AAAA e as barras postas sozinhas', async () => {
    const f = jest.fn();
    await montar(<CampoDataTexto rotulo="Data" valor="" aoMudar={f} testID="d" />);
    const input = screen.getByLabelText('Data');
    expect(input.props.keyboardType).toBe('number-pad');
    expect(input.props.placeholder).toBe('DD/MM/AAAA');
    await fireEvent.changeText(input, '28112026');
    expect(f).toHaveBeenLastCalledWith('28/11/2026');
  });

  it('mostra o erro', async () => {
    await montar(<CampoDataTexto rotulo="Data" valor="31/02/2026" aoMudar={() => {}} erro="Escreve a data assim: 28/11/2026." />);
    expect(screen.getByText('Escreve a data assim: 28/11/2026.')).toBeTruthy();
  });
});

describe('CampoData (iOS: calendário nativo)', () => {
  it('sem data: "Escolher a data", e o toque põe hoje', async () => {
    const f = jest.fn();
    await montar(<CampoData rotulo="Data" valor="" aoMudar={f} testID="d" />);
    expect(screen.getByText('Escolher a data')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('d'));
    expect(f).toHaveBeenLastCalledWith(campoDaData(new Date()));
  });

  it('com data: o calendário compacto da Apple, sem teclado', async () => {
    await montar(<CampoData rotulo="Data" valor="28/11/2026" aoMudar={() => {}} testID="d" />);
    const picker = screen.getByTestId('d');
    expect(picker.props.keyboardType).toBeUndefined();
    expect(screen.queryByText('Escolher a data')).toBeNull();
  });

  it('opcional: com data há "Tirar a data", que deixa o campo vazio; sem data não aparece', async () => {
    const f = jest.fn();
    const r = await montar(<CampoData rotulo="Data alvo" valor="28/11/2026" aoMudar={f} opcional testID="d" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar a data' }));
    expect(f).toHaveBeenLastCalledWith('');
    await r.unmount();
    await montar(<CampoData rotulo="Data alvo" valor="" aoMudar={f} opcional testID="d" />);
    expect(screen.queryByRole('button', { name: 'Tirar a data' })).toBeNull();
  });

  it('sem opcional, não há "Tirar a data"', async () => {
    await montar(<CampoData rotulo="Data" valor="28/11/2026" aoMudar={() => {}} testID="d" />);
    expect(screen.queryByRole('button', { name: 'Tirar a data' })).toBeNull();
  });

  it('mostra o erro', async () => {
    await montar(<CampoData rotulo="Data" valor="" aoMudar={() => {}} erro="Escolhe a data." />);
    expect(screen.getByText('Escolhe a data.')).toBeTruthy();
  });
});

describe('dataDoCampo / campoDaData', () => {
  it('ida e volta sem mudar o dia', () => {
    const d = dataDoCampo('01/03/2026');
    expect(d?.getDate()).toBe(1);
    expect(d?.getMonth()).toBe(2);
    expect(campoDaData(d!)).toBe('01/03/2026');
  });

  it('null para datas que não existem', () => {
    expect(dataDoCampo('31/02/2026')).toBeNull();
    expect(dataDoCampo('')).toBeNull();
  });
});
