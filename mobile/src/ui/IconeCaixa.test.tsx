import { screen } from '@testing-library/react-native';
import { IconeCaixa } from './IconeCaixa';
import { estilo, montar } from './testUtil';

describe('IconeCaixa', () => {
  it('quadrado de 40 por defeito, ícone de 22 centrado', async () => {
    await montar(<IconeCaixa nome="calendario" testID="ic-x" />);
    const s = estilo(screen.getByTestId('ic-x').props.style);
    expect(s).toMatchObject({ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' });
    expect(screen.getByTestId('ic-x-svg', { includeHiddenElements: true }).props).toMatchObject({ width: 22, height: 22 });
  });
  it("tamanho 'g' dá 48 e aceita estilo extra", async () => {
    await montar(<IconeCaixa nome="momentos" tamanho="g" testID="ic-y" estilo={{ marginBottom: 16 }} />);
    expect(estilo(screen.getByTestId('ic-y').props.style)).toMatchObject({ width: 48, height: 48, marginBottom: 16 });
  });
});
