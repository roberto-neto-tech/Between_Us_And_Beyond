import { fireEvent, screen } from '@testing-library/react-native';
import { TEMAS } from '../tema';
import { Campo } from './Campo';
import { estilo, montar } from './testUtil';

const linho = TEMAS.find((t) => t.id === 'linho')!.claro;

describe('Campo', () => {
  it('rótulo visível, accessibilityLabel e onChangeText', async () => {
    const f = jest.fn();
    await montar(<Campo rotulo="Email" valor="" aoMudar={f} testID="c" />);
    expect(screen.getByText('Email')).toBeTruthy();
    const input = screen.getByLabelText('Email');
    fireEvent.changeText(input, 'marina@exemplo.pt');
    expect(f).toHaveBeenCalledWith('marina@exemplo.pt');
  });

  it('altura 48, raio 14, borda normal', async () => {
    await montar(<Campo rotulo="Email" valor="" aoMudar={() => {}} testID="c" />);
    const s = estilo(screen.getByTestId('c').props.style);
    expect(s.height).toBe(48);
    expect(s.borderRadius).toBe(14);
    expect(s.borderColor).toBe(linho.linhaForte);
  });

  it('com foco, a borda fica no destaque', async () => {
    await montar(<Campo rotulo="Email" valor="" aoMudar={() => {}} testID="c" />);
    await fireEvent(screen.getByTestId('c'), 'focus');
    expect(estilo(screen.getByTestId('c').props.style).borderColor).toBe(linho.destaqueTexto);
    await fireEvent(screen.getByTestId('c'), 'blur');
    expect(estilo(screen.getByTestId('c').props.style).borderColor).toBe(linho.linhaForte);
  });

  it('erro em baixo, no perigo, e borda no perigo', async () => {
    await montar(<Campo rotulo="Email" valor="x" aoMudar={() => {}} erro="Escreve um email válido." testID="c" />);
    const e = screen.getByText('Escreve um email válido.');
    expect(estilo(e.props.style).color).toBe(linho.perigo);
    expect(estilo(screen.getByTestId('c').props.style).borderColor).toBe(linho.perigo);
    expect(screen.getByLabelText('Email').props.accessibilityHint).toBe('Escreve um email válido.');
  });

  it('variante código: grande, centrada e com espaçamento entre letras compensado', async () => {
    await montar(<Campo rotulo="Código" valor="123" aoMudar={() => {}} variante="codigo" testID="c" />);
    const s = estilo(screen.getByTestId('c').props.style);
    expect(s.height).toBe(56);
    expect(s.borderRadius).toBe(14);
    expect(s.textAlign).toBe('center');
    expect(s.letterSpacing).toBeGreaterThan(0);
    expect(Number(s.fontSize)).toBeGreaterThanOrEqual(24);
    // O espaço depois da última letra é compensado à esquerda, para o texto ficar mesmo ao centro.
    expect(s.paddingLeft).toBe(Number(s.paddingRight) + Number(s.letterSpacing));
  });
});
