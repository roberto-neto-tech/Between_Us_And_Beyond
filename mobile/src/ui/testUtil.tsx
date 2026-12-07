import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { TemaForcado, TemaProvider } from '../tema';

/** Monta dentro do tema (por defeito Linho claro) e espera que o Provider leia o armazenamento. */
export async function montar(ui: ReactElement, temaId = 'linho', modo: 'claro' | 'escuro' = 'claro') {
  return await render(
    <TemaProvider>
      <TemaForcado temaId={temaId} modo={modo}>
        {ui}
      </TemaForcado>
    </TemaProvider>,
  );
}

/** Junta estilos (arrays/objetos) num só objeto. */
export function estilo(s: unknown): Record<string, unknown> {
  if (Array.isArray(s)) return Object.assign({}, ...s.map(estilo));
  return (s as Record<string, unknown>) ?? {};
}
