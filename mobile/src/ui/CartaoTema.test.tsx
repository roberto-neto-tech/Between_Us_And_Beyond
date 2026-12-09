import { fireEvent, screen } from '@testing-library/react-native';
import { razao, TEMAS } from '../tema';
import { CartaoTema, MiniTema } from './CartaoTema';
import { estilo, montar } from './testUtil';

const TEXTOS = { dia: 'Hoje', frase: 'O teu riso.', botao: 'Guardar' };
const salvia = TEMAS.find((t) => t.id === 'salvia')!;

describe('MiniTema', () => {
  it('pinta com as cores do tema dado, não com as do tema atual', async () => {
    await montar(<MiniTema tema={salvia} modo="escuro" textos={TEXTOS} testID="m" />, 'linho', 'claro');
    expect(estilo(screen.getByTestId('m', { includeHiddenElements: true }).props.style).backgroundColor).toBe(salvia.escuro.fundo);
    const botao = screen.getByText('Guardar', { includeHiddenElements: true });
    expect(razao(estilo(botao.props.style).color as string, salvia.escuro.destaque)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('CartaoTema', () => {
  it('é uma opção com o nome; o ativo está marcado e tem o visto', async () => {
    const f = jest.fn();
    await montar(<CartaoTema tema={salvia} modo="claro" textos={TEXTOS} ativo aoEscolher={f} />);
    const r = screen.getByRole('radio', { name: 'Sálvia & Pêssego' });
    expect(r).toBeChecked();
    expect(screen.getByTestId('ic-tema-ativo')).toBeTruthy();
    fireEvent.press(r);
    expect(f).toHaveBeenCalled();
  });
  it('as ações ficam fora da opção', async () => {
    const editar = jest.fn();
    await montar(
      <CartaoTema tema={salvia} modo="claro" textos={TEXTOS} ativo={false} aoEscolher={() => {}} acoes={[{ titulo: 'Editar', rotulo: 'Editar: Sálvia', aoPremir: editar }]} />,
    );
    expect(screen.queryByTestId('ic-tema-ativo')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Editar: Sálvia' }));
    expect(editar).toHaveBeenCalled();
  });
});
