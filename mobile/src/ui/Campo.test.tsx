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
    const f = estilo(screen.getByTestId('c').props.style);
    expect(f.borderColor).toBe(linho.destaqueTexto);
    // Borda de 2 sem mexer no texto: o recheio perde o que a borda ganha.
    expect(f.borderWidth).toBe(2);
    expect(Number(f.paddingHorizontal) + Number(f.borderWidth)).toBe(16 + 1);
    expect(f.height).toBe(48);
    await fireEvent(screen.getByTestId('c'), 'blur');
    expect(estilo(screen.getByTestId('c').props.style)).toMatchObject({ borderColor: linho.linhaForte, borderWidth: 1, paddingHorizontal: 16 });
  });

  it('ajuda em baixo, no suave, só sem erro', async () => {
    const r = await montar(<Campo rotulo="Código" valor="" aoMudar={() => {}} ajuda="Enviámos um código novo." />);
    expect(estilo(screen.getByText('Enviámos um código novo.').props.style).color).toBe(linho.suave);
    await r.unmount();
    await montar(<Campo rotulo="Código" valor="" aoMudar={() => {}} ajuda="Enviámos um código novo." erro="Errado." />);
    expect(screen.queryByText('Enviámos um código novo.')).toBeNull();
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

describe('Campo com ícone, sem rótulo visível e à mão', () => {
  it('ícone à esquerda numa caixa "ic-…" centrada por flex; o texto começa depois dela', async () => {
    await montar(<Campo rotulo="Procurar" semRotulo icone="procurar" valor="" aoMudar={() => {}} testID="c" />);
    const caixa = estilo(screen.getByTestId('ic-campo').props.style);
    expect(caixa).toMatchObject({ position: 'absolute', left: 0, top: 0, width: 44, height: 48, alignItems: 'center', justifyContent: 'center' });
    expect(estilo(screen.getByTestId('c').props.style).paddingLeft).toBe(44);
    // Sem rótulo visível, mas os leitores de ecrã continuam a dizê-lo.
    expect(screen.queryByText('Procurar')).toBeNull();
    expect(screen.getByLabelText('Procurar')).toBeTruthy();
  });

  it('à mão: várias linhas em Caveat, texto em cima, altura mínima 144', async () => {
    await montar(<Campo rotulo="O que amaste hoje?" semRotulo variante="mao" valor="" aoMudar={() => {}} testID="c" />);
    const input = screen.getByTestId('c');
    expect(input.props.multiline).toBe(true);
    const s = estilo(input.props.style);
    expect(s).toMatchObject({ fontFamily: 'Caveat_500Medium', textAlignVertical: 'top', minHeight: 144 });
    expect(s.height).toBeUndefined();
  });

  it('longo: várias linhas na letra normal, a crescer de 144', async () => {
    await montar(<Campo rotulo="O que querem lembrar" variante="longo" valor="" aoMudar={() => {}} testID="c" />);
    const input = screen.getByTestId('c');
    expect(input.props.multiline).toBe(true);
    const s = estilo(input.props.style);
    expect(s).toMatchObject({ fontFamily: 'PlusJakartaSans_500Medium', textAlignVertical: 'top', minHeight: 144 });
    expect(s.height).toBeUndefined();
  });
});
