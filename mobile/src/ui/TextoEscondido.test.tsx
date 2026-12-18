import { screen, within } from '@testing-library/react-native';
import { TEMAS } from '../tema';
import { estilo, montar } from './testUtil';
import { LINHAS_FICTICIAS, TextoEscondido } from './TextoEscondido';

describe('TextoEscondido', () => {
  it('não tem texto real: só as linhas fictícias fixas por baixo do desfoque', async () => {
    await montar(<TextoEscondido linha={25} texto="Já respondeu. Responde para ver." convite />);
    const bloco = screen.getByTestId('bloco-desfocado', { includeHiddenElements: true });
    expect(within(bloco).queryAllByText(/./, { includeHiddenElements: true })).toHaveLength(0);
    expect(within(bloco).getAllByTestId(/^linha-ficticia-/, { includeHiddenElements: true })).toHaveLength(LINHAS_FICTICIAS.length);
    // O único texto é a explicação.
    expect(screen.getAllByText(/./)).toHaveLength(1);
    expect(screen.getByText('Já respondeu. Responde para ver.')).toBeTruthy();
  });

  it('o bloco desfocado fica escondido da acessibilidade', async () => {
    await montar(<TextoEscondido linha={25} texto="x" convite />);
    expect(screen.queryByTestId('bloco-desfocado')).toBeNull();
    const bloco = screen.getByTestId('bloco-desfocado', { includeHiddenElements: true });
    expect(bloco.props.accessibilityElementsHidden).toBe(true);
    expect(bloco.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('as linhas têm a altura de linha pedida (a mesma do texto que escondem)', async () => {
    await montar(<TextoEscondido linha={25} texto="x" convite />);
    const l = estilo(screen.getByTestId('linha-ficticia-0', { includeHiddenElements: true }).props.style);
    expect((l.height as number) + 2 * (l.marginVertical as number)).toBe(25);
  });

  it('convite no destaque; sem convite, uma nota calma', async () => {
    const linho = TEMAS.find((x) => x.id === 'linho')!.claro;
    const r = await montar(<TextoEscondido linha={25} texto="convite" convite />);
    expect(estilo(screen.getByText('convite').props.style).color).not.toBe(linho.suave);
    await r.unmount();
    await montar(<TextoEscondido linha={25} texto="nota" convite={false} />);
    expect(estilo(screen.getByText('nota').props.style).color).toBe(linho.suave);
  });
});
