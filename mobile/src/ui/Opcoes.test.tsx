import { fireEvent, screen } from '@testing-library/react-native';
import { Opcoes } from './Opcoes';
import { estilo, montar } from './testUtil';

const OPCOES = [
  { valor: 'ele', texto: 'Ele' },
  { valor: 'ela', texto: 'Ela' },
  { valor: 'neutro', texto: 'Neutro' },
] as const;

describe('Opcoes', () => {
  it('rótulo visível, botões de rádio e escolha', async () => {
    const f = jest.fn();
    await montar(<Opcoes rotulo="Como preferes?" opcoes={OPCOES} valor="ela" aoEscolher={f} />);
    expect(screen.getByText('Como preferes?')).toBeTruthy();
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'Ela' }).props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByRole('radio', { name: 'Ele' }).props.accessibilityState).toMatchObject({ checked: false });
    fireEvent.press(screen.getByRole('radio', { name: 'Neutro' }));
    expect(f).toHaveBeenCalledWith('neutro');
  });

  it('cada opção tem 48 de altura, raio 14 e 12 de recheio de cada lado', async () => {
    await montar(<Opcoes rotulo="X" opcoes={OPCOES} valor={null} aoEscolher={() => {}} testID="o" />);
    const s = estilo(screen.getByTestId('o-ele').props.style);
    expect(s.height).toBe(48);
    expect(s.borderRadius).toBe(14);
    expect(s.paddingHorizontal).toBe(12);
  });

  it('mostra o erro', async () => {
    await montar(<Opcoes rotulo="X" opcoes={OPCOES} valor={null} aoEscolher={() => {}} erro="Escolhe uma opção." />);
    expect(screen.getByText('Escolhe uma opção.')).toBeTruthy();
  });
});
