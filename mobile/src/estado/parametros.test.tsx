import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { ler, PARAMETROS_PADRAO, ParametrosProvider, useParametros } from './parametros';

describe('ler', () => {
  it('sem nada guardado: o padrão (slides desligados, 5 s)', () => {
    expect(ler(null)).toEqual(PARAMETROS_PADRAO);
    expect(PARAMETROS_PADRAO).toEqual({ momentosSlides: false, momentosSlidesSegundos: 5 });
  });

  it('guarda o que é válido e ignora o resto', () => {
    expect(ler('{"momentosSlides":true,"momentosSlidesSegundos":8}')).toEqual({ momentosSlides: true, momentosSlidesSegundos: 8 });
    expect(ler('{"momentosSlides":"sim","momentosSlidesSegundos":7}')).toEqual(PARAMETROS_PADRAO);
    expect(ler('isto não é json')).toEqual(PARAMETROS_PADRAO);
  });
});

function Ver() {
  const { parametros, mudar } = useParametros();
  return (
    <Text testID="v" onPress={() => mudar({ momentosSlides: true })}>
      {String(parametros.momentosSlides)}
    </Text>
  );
}

describe('ParametrosProvider', () => {
  beforeEach(() => AsyncStorage.clear());

  it('lê o que está guardado e guarda o que muda', async () => {
    await AsyncStorage.setItem('parametros.v1', '{"momentosSlidesSegundos":3}');
    const r = await render(
      <ParametrosProvider>
        <Ver />
      </ParametrosProvider>,
    );
    expect(r.getByTestId('v').props.children).toBe('false');
    await act(async () => r.getByTestId('v').props.onPress());
    expect(r.getByTestId('v').props.children).toBe('true');
    await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem('parametros.v1')) ?? '{}')).toEqual({ momentosSlides: true, momentosSlidesSegundos: 3 }));
  });
});
