import { fireEvent, screen } from '@testing-library/react-native';
import { PaletaCores } from './PaletaCores';
import { estilo, montar } from './testUtil';

const CORES = [
  { valor: '#E8634F', hex: '#E8634F', nome: 'Coral' },
  { valor: '#2F6B55', hex: '#2F6B55', nome: 'Sálvia' },
  { valor: '#F2A93B', hex: '#F2A93B', nome: 'Âmbar' },
];

describe('PaletaCores', () => {
  it('cada amostra é uma opção de 44; a escolhida tem o visto (caixa ic-)', async () => {
    const f = jest.fn();
    await montar(<PaletaCores rotulo="Destaque" cores={CORES} colunas={6} valor="#2F6B55" aoEscolher={f} />);
    expect(screen.getByRole('radio', { name: 'Sálvia' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Coral' })).not.toBeChecked();
    const caixa = screen.getByTestId('ic-amostra-2F6B55');
    expect(estilo(caixa.props.style)).toMatchObject({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' });
    expect(screen.queryByTestId('ic-amostra-E8634F')).toBeNull();
    fireEvent.press(screen.getByRole('radio', { name: 'Âmbar' }));
    expect(f).toHaveBeenCalledWith('#F2A93B');
  });
});
