import { fireEvent, screen } from '@testing-library/react-native';
import { TEMAS, razao } from '../tema';
import { AcaoTexto } from './AcaoTexto';
import { estilo, montar } from './testUtil';

describe('AcaoTexto', () => {
  it('é um botão com o título como rótulo', async () => {
    const f = jest.fn();
    await montar(<AcaoTexto titulo="Editar" aoPremir={f} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }));
    expect(f).toHaveBeenCalled();
  });

  it('alvo de toque 44 sem ocupar mais do que a linha de 24 (margens negativas)', async () => {
    await montar(<AcaoTexto titulo="Editar" aoPremir={() => {}} testID="a" />);
    const s = estilo(screen.getByTestId('a').props.style);
    expect(s).toMatchObject({ minHeight: 44, minWidth: 44, marginVertical: -10, alignItems: 'center', justifyContent: 'center' });
    // O texto fica alinhado com a borda do conteúdo: o recheio da direita sai pela margem.
    expect(Number(s.paddingHorizontal) + Number(s.marginRight)).toBe(0);
  });

  it.each(['linho', 'lilas', 'salvia'])('%s: texto no destaque com contraste ≥ 4,5 sobre o cartão (claro e escuro)', async (id) => {
    for (const modo of ['claro', 'escuro'] as const) {
      const c = TEMAS.find((t) => t.id === id)![modo];
      await montar(<AcaoTexto titulo="Editar" aoPremir={() => {}} />, id, modo);
      const cor = estilo(screen.getByText('Editar').props.style).color as string;
      expect(razao(cor, c.cartao)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('AcaoTexto com rótulo', () => {
  it('o rótulo substitui o título para os leitores de ecrã', async () => {
    await montar(<AcaoTexto titulo="Editar" rotulo="Editar: 6 dez" aoPremir={() => {}} />);
    expect(screen.getByRole('button', { name: 'Editar: 6 dez' })).toBeTruthy();
    expect(screen.getByText('Editar')).toBeTruthy();
  });
});
