import { fireEvent, screen } from '@testing-library/react-native';
import { Linha } from './Linha';
import { estilo, montar } from './testUtil';

describe('Linha', () => {
  it('altura 48, título e valor', async () => {
    await montar(<Linha titulo="Lembrete diário" valor="21:00" testID="l" />);
    expect(await screen.findByText('Lembrete diário')).toBeTruthy();
    expect(screen.getByText('21:00')).toBeTruthy();
    expect(estilo(screen.getByTestId('l').props.style).height).toBe(48);
  });

  it('com aoPremir é um botão e mostra a seta desenhada', async () => {
    const f = jest.fn();
    await montar(<Linha titulo="Tema" aoPremir={f} />);
    const b = await screen.findByRole('button', { name: 'Tema' });
    fireEvent.press(b);
    expect(f).toHaveBeenCalled();
    expect(screen.getByTestId('linha-seta', { includeHiddenElements: true })).toBeTruthy();
  });

  it('sem aoPremir não tem seta nem papel de botão', async () => {
    await montar(<Linha titulo="Versão" valor="1.0" />);
    await screen.findByText('Versão');
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByTestId('linha-seta', { includeHiddenElements: true })).toBeNull();
  });
});
