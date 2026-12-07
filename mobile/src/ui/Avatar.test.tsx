import { screen } from '@testing-library/react-native';
import { razao } from '../tema';
import { Avatar } from './Avatar';
import { estilo, montar } from './testUtil';

describe('Avatar', () => {
  it.each([24, 32, 72] as const)('tamanho %i, redondo, inicial centrada por flex', async (t) => {
    await montar(<Avatar nome="roberto" quem="eu" tamanho={t} testID="a" />);
    const s = estilo((await screen.findByTestId('av-a')).props.style);
    expect(s).toMatchObject({ width: t, height: t, borderRadius: t / 2, alignItems: 'center', justifyContent: 'center' });
    expect(screen.getByText('R')).toBeTruthy();
  });

  it('testID começa sempre por av- (a verificação visual mede a inicial)', async () => {
    await montar(<Avatar nome="Marina" quem="par" />);
    expect(await screen.findByTestId('av-par')).toBeTruthy();
  });

  it('tem nome acessível', async () => {
    await montar(<Avatar nome="Marina" quem="par" />);
    expect(await screen.findByLabelText('Marina')).toBeTruthy();
  });

  it.each(['linho', 'lilas', 'salvia'])('%s claro/escuro: inicial com contraste >= 4,5', async (id) => {
    for (const modo of ['claro', 'escuro'] as const) {
      const r = await montar(
        <>
          <Avatar nome="R" quem="eu" testID="a" />
          <Avatar nome="M" quem="par" testID="b" />
        </>,
        id,
        modo,
      );
      for (const [tid, l] of [['av-a', 'R'], ['av-b', 'M']]) {
        const fundo = estilo((await screen.findByTestId(tid)).props.style).backgroundColor as string;
        const cor = estilo(screen.getByText(l).props.style).color as string;
        expect(razao(cor, fundo)).toBeGreaterThanOrEqual(4.5);
      }
      await r.unmount();
    }
  });
});
