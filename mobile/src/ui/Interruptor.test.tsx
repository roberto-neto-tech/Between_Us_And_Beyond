import { fireEvent, screen } from '@testing-library/react-native';
import { Interruptor } from './Interruptor';
import { estilo, montar } from './testUtil';

describe('Interruptor', () => {
  it('a linha inteira é um "switch" com o estado; tocar muda', async () => {
    const f = jest.fn();
    await montar(<Interruptor titulo="Lembrete diário" valor={false} aoMudar={f} testID="i" />);
    const s = screen.getByRole('switch', { name: 'Lembrete diário' });
    expect(s).not.toBeChecked();
    fireEvent.press(s);
    expect(f).toHaveBeenCalledWith(true);
  });
  it('ligado: bola à direita; desligado: à esquerda (pela caixa)', async () => {
    const r = await montar(<Interruptor titulo="L" valor aoMudar={() => {}} testID="i" />);
    expect(estilo(screen.getByTestId('i-pista').props.style).justifyContent).toBe('flex-end');
    expect(screen.getByRole('switch')).toBeChecked();
    await r.unmount();
    await montar(<Interruptor titulo="L" valor={false} aoMudar={() => {}} testID="i" />);
    expect(estilo(screen.getByTestId('i-pista').props.style).justifyContent).toBe('flex-start');
  });
  it('altura mínima de 48', async () => {
    await montar(<Interruptor titulo="L" valor aoMudar={() => {}} testID="i" />);
    expect(estilo(screen.getByTestId('i').props.style).minHeight).toBe(48);
  });
});
