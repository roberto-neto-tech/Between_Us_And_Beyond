import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { Cartao } from './Cartao';
import { estilo, montar } from './testUtil';

describe('Cartao', () => {
  it('fundo do cartão, raio 16, padding 16 e borda', async () => {
    await montar(
      <Cartao testID="c">
        <Text>Olá</Text>
      </Cartao>,
    );
    const s = estilo((await screen.findByTestId('c')).props.style);
    expect(s).toMatchObject({ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1 });
  });

  it('semPadding', async () => {
    await montar(
      <Cartao testID="c" semPadding>
        <Text>Olá</Text>
      </Cartao>,
    );
    expect(estilo((await screen.findByTestId('c')).props.style).padding).toBe(0);
  });

  it('tocável sem rótulo não compila', () => {
    // @ts-expect-error aoPremir exige rotulo
    const el = <Cartao aoPremir={() => {}}>x</Cartao>;
    expect(el).toBeTruthy();
  });

  it('com aoPremir é um botão com rótulo', async () => {
    const f = jest.fn();
    await montar(
      <Cartao rotulo="Abrir momento" aoPremir={f}>
        <Text>Olá</Text>
      </Cartao>,
    );
    fireEvent.press(await screen.findByRole('button', { name: 'Abrir momento' }));
    expect(f).toHaveBeenCalled();
  });
});
