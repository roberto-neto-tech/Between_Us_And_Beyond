import { screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ComBarraTabs, Ecra } from './Ecra';
import { estilo, montar } from './testUtil';

const metricas = { frame: { x: 0, y: 0, width: 375, height: 812 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

describe('Ecra', () => {
  it('margens laterais de 16 no conteúdo (testID ecra)', async () => {
    await montar(
      <SafeAreaProvider initialMetrics={metricas}>
        <Ecra>
          <Text>Olá</Text>
        </Ecra>
      </SafeAreaProvider>,
    );
    const s = estilo((await screen.findByTestId('ecra')).props.style);
    expect(s.paddingLeft).toBe(16);
    expect(s.paddingRight).toBe(16);
    expect(screen.getByText('Olá')).toBeTruthy();
  });

  it('fim do conteúdo: área segura + 24; nos separadores só 24 (a barra já ocupa a área segura)', async () => {
    const r = await montar(
      <SafeAreaProvider initialMetrics={metricas}>
        <Ecra>
          <Text>Olá</Text>
        </Ecra>
      </SafeAreaProvider>,
    );
    expect(estilo((await screen.findByTestId('ecra-scroll')).props.contentContainerStyle).paddingBottom).toBe(34 + 24);
    r.unmount();
    await montar(
      <SafeAreaProvider initialMetrics={metricas}>
        <ComBarraTabs.Provider value>
          <Ecra>
            <Text>Olá</Text>
          </Ecra>
        </ComBarraTabs.Provider>
      </SafeAreaProvider>,
    );
    expect(estilo((await screen.findByTestId('ecra-scroll')).props.contentContainerStyle).paddingBottom).toBe(24);
  });
});
