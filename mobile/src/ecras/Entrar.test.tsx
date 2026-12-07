import { fireEvent, screen } from '@testing-library/react-native';
import { montar } from '../ui/testUtil';
import { Entrar, type PropsEntrar } from './Entrar';

const base = (): PropsEntrar => ({
  fase: 'email',
  email: '',
  aoMudarEmail: jest.fn(),
  codigo: '',
  aoMudarCodigo: jest.fn(),
  mostrarApple: false,
  aoApple: jest.fn(),
  aoGoogle: jest.fn(),
  aoEnviarCodigo: jest.fn(),
  aoEntrar: jest.fn(),
  aoOutroEmail: jest.fn(),
});

describe('Entrar', () => {
  it('título da app, subtítulo, Google e email', async () => {
    const p = base();
    await montar(<Entrar {...p} />);
    expect(screen.getByText('Entre Nós e Mais Além')).toBeTruthy();
    expect(screen.getByText('O vosso espaço a dois.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar com o Google' }));
    expect(p.aoGoogle).toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Email'), 'marina@exemplo.pt');
    expect(p.aoMudarEmail).toHaveBeenCalledWith('marina@exemplo.pt');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar código' }));
    expect(p.aoEnviarCodigo).toHaveBeenCalled();
  });

  it('o botão da Apple só aparece quando pedido', async () => {
    const r = await montar(<Entrar {...base()} />);
    expect(screen.queryByTestId('botao-apple')).toBeNull();
    await r.unmount();
    await montar(<Entrar {...base()} mostrarApple />);
    expect(screen.getByTestId('botao-apple')).toBeTruthy();
  });

  it('fase do código: mostra o email, o campo de 6 dígitos e "Usar outro email"', async () => {
    const p = { ...base(), fase: 'codigo' as const, email: 'marina@exemplo.pt' };
    await montar(<Entrar {...p} erroCampo="O código tem 6 dígitos. Confirma no teu email." />);
    expect(screen.getByText('Enviámos um código de 6 dígitos para marina@exemplo.pt.')).toBeTruthy();
    expect(screen.getByLabelText('Código').props.maxLength).toBe(6);
    expect(screen.getByText('O código tem 6 dígitos. Confirma no teu email.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Usar outro email' }));
    expect(p.aoOutroEmail).toHaveBeenCalled();
  });
});
