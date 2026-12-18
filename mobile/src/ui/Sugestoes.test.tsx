import { fireEvent, screen } from '@testing-library/react-native';
import { Sugestoes } from './Sugestoes';
import { estilo, montar } from './testUtil';

const OPCOES = ['Restaurante', 'Passeio', 'Viagem'];

describe('Sugestoes', () => {
  it('pílulas de 44 de altura; a escolhida fica marcada', async () => {
    await montar(<Sugestoes rotulo="Sugestões" opcoes={OPCOES} valor="Passeio" aoEscolher={() => {}} />);
    const passeio = screen.getByRole('radio', { name: 'Passeio' });
    expect(passeio.props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByRole('radio', { name: 'Viagem' }).props.accessibilityState).toMatchObject({ checked: false });
    expect(estilo(passeio.props.style).height).toBe(44);
  });

  it('tocar escolhe; tocar na escolhida tira a escolha', async () => {
    const f = jest.fn();
    await montar(<Sugestoes rotulo="Sugestões" opcoes={OPCOES} valor="Passeio" aoEscolher={f} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Viagem' }));
    expect(f).toHaveBeenLastCalledWith('Viagem');
    await fireEvent.press(screen.getByRole('radio', { name: 'Passeio' }));
    expect(f).toHaveBeenLastCalledWith(null);
  });
});
