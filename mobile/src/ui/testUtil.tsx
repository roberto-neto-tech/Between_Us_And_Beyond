import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TemaForcado, TemaProvider } from '../tema';

const METRICAS = { frame: { x: 0, y: 0, width: 375, height: 812 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

/** Monta dentro do tema (por defeito Linho claro) e espera que o Provider leia o armazenamento. */
export async function montar(ui: ReactElement, temaId = 'linho', modo: 'claro' | 'escuro' = 'claro') {
  return await render(
    <SafeAreaProvider initialMetrics={METRICAS}>
      <TemaProvider>
        <TemaForcado temaId={temaId} modo={modo}>
          {ui}
        </TemaForcado>
      </TemaProvider>
    </SafeAreaProvider>,
  );
}

/** Junta estilos (arrays/objetos) num só objeto. */
export function estilo(s: unknown): Record<string, unknown> {
  if (Array.isArray(s)) return Object.assign({}, ...s.map(estilo));
  return (s as Record<string, unknown>) ?? {};
}
