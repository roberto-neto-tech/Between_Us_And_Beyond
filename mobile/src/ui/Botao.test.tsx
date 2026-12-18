import { fireEvent, screen } from '@testing-library/react-native';
import { Botao } from './Botao';
import { estilo, montar } from './testUtil';

describe('Botao', () => {
  it('mostra o título, é um botão e chama aoPremir', async () => {
    const f = jest.fn();
    await montar(<Botao titulo="Guardar" aoPremir={f} />);
    const b = await screen.findByRole('button', { name: 'Guardar' });
    fireEvent.press(b);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('altura 48 e raio 14', async () => {
    await montar(<Botao titulo="Guardar" aoPremir={() => {}} testID="b" />);
    const s = estilo((await screen.findByTestId('b-caixa')).props.style);
    expect(s.height).toBe(48);
    expect(s.borderRadius).toBe(14);
  });

  it('a carregar: não chama aoPremir, fica ocupado e mostra o indicador', async () => {
    const f = jest.fn();
    await montar(<Botao titulo="Guardar" aoPremir={f} aCarregar />);
    const b = await screen.findByRole('button', { name: 'Guardar' });
    expect(b.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    fireEvent.press(b);
    expect(f).not.toHaveBeenCalled();
    expect(screen.getByTestId('botao-indicador')).toBeTruthy();
  });

  it('desativado não chama aoPremir', async () => {
    const f = jest.fn();
    await montar(<Botao titulo="Guardar" aoPremir={f} desativado />);
    fireEvent.press(await screen.findByRole('button', { name: 'Guardar' }));
    expect(f).not.toHaveBeenCalled();
  });

  it('desativado: cores neutras e opaco (lê-se, mas sem cor de ação nem gradiente)', async () => {
    await montar(<Botao titulo="Criar" variante="secundario" aoPremir={() => {}} desativado testID="b" />, 'lilas', 'escuro');
    const caixa = estilo(screen.getByTestId('b-caixa').props.style);
    expect(caixa.opacity).toBe(1);
    expect(caixa.borderWidth).toBe(1);
    expect(screen.queryByTestId('botao-gradiente')).toBeNull();
    const r = await montar(<Botao titulo="Guardar" aoPremir={() => {}} desativado testID="p" />, 'lilas');
    expect(r.queryAllByTestId('botao-gradiente')).toHaveLength(0);
  });

  it('perigo desativado: continua com a cor do perigo, esbatido (não fica cinzento)', async () => {
    await montar(<Botao titulo="Sair do espaço" variante="perigo" aoPremir={() => {}} desativado testID="s" />);
    const caixa = estilo(screen.getByTestId('s-caixa').props.style);
    expect(caixa.opacity).toBe(0.5);
    expect(caixa.borderColor).toBe(estilo(screen.getByText('Sair do espaço').props.style).color);
    expect(screen.getByRole('button', { name: 'Sair do espaço' })).toBeDisabled();
  });

  it('gradiente só no Lilás (primário)', async () => {
    const r = await montar(<Botao titulo="Guardar" aoPremir={() => {}} />, 'lilas');
    expect(await screen.findByTestId('botao-gradiente')).toBeTruthy();
    await r.unmount();
    for (const id of ['linho', 'salvia']) {
      const r2 = await montar(<Botao titulo="Guardar" aoPremir={() => {}} />, id);
      await screen.findByRole('button', { name: 'Guardar' });
      expect(screen.queryByTestId('botao-gradiente')).toBeNull();
      await r2.unmount();
    }
  });

  it('secundário e perigo não usam gradiente, nem no Lilás', async () => {
    await montar(
      <>
        <Botao titulo="A" variante="secundario" aoPremir={() => {}} />
        <Botao titulo="B" variante="perigo" aoPremir={() => {}} />
      </>,
      'lilas',
    );
    await screen.findByRole('button', { name: 'A' });
    expect(screen.queryByTestId('botao-gradiente')).toBeNull();
  });

  it('neutro: fundo do cartão com borda; logo do Google à esquerda', async () => {
    await montar(<Botao titulo="Continuar com o Google" variante="neutro" logo="google" aoPremir={() => {}} testID="g" />, 'lilas');
    const s = estilo((await screen.findByTestId('g-caixa')).props.style);
    expect(s.borderWidth).toBe(1);
    expect(s.height).toBe(48);
    expect(screen.getByTestId('logo-google', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('botao-gradiente')).toBeNull();
  });
});
