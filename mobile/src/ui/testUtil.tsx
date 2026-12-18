import { fireEvent, render, screen } from '@testing-library/react-native';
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

/**
 * Escolhe uma data (DD/MM/AAAA) no `CampoData` nativo, como se fosse no calendário da Apple.
 * Sem data ainda, toca primeiro em "Escolher a data" para o calendário aparecer.
 */
export async function escolherData(rotulo: string, texto: string) {
  if (screen.queryByText('Escolher a data')) await fireEvent.press(screen.getByLabelText(rotulo));
  const [d, m, a] = texto.split('/').map(Number);
  await fireEvent(screen.getByLabelText(rotulo), 'change', { nativeEvent: { timestamp: new Date(a, m - 1, d, 12).getTime() } });
}

/** Escolhe uma hora ("HH:MM") na roda de um `CampoHora` nativo. */
export async function escolherHora(rotulo: string, texto: string) {
  const [h, m] = texto.split(':').map(Number);
  const x = new Date();
  x.setHours(h, m, 0, 0);
  await fireEvent(screen.getByLabelText(rotulo), 'change', { nativeEvent: { timestamp: x.getTime() } });
}

/** A data (DD/MM/AAAA) mostrada no calendário de um `CampoData` nativo. */
export function dataEscolhida(rotulo: string): string {
  const ms = screen.getByLabelText(rotulo).props.date as number;
  const x = new Date(ms);
  return `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}/${x.getFullYear()}`;
}
