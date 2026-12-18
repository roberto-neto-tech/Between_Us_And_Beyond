// Para onde vai a app conforme o estado da conta (puro, testado em rota.test.ts).
export type EstadoConta = { sessao: boolean; perfil: boolean; espaco: boolean };
export type RotaInicial = '/entrar' | '/primeira-vez/perfil' | '/primeira-vez/espaco' | '/(tabs)/diario';

export function rotaInicial(s: EstadoConta): RotaInicial {
  if (!s.sessao) return '/entrar';
  if (!s.perfil) return '/primeira-vez/perfil';
  if (!s.espaco) return '/primeira-vez/espaco';
  return '/(tabs)/diario';
}

/** Ecrãs que só fazem sentido antes de a conta estar pronta. */
const ANTES = new Set(['', 'entrar', 'primeira-vez']);

/**
 * Para onde redirecionar a partir dos `segments` atuais (expo-router), ou `null` para ficar.
 * Antes de a conta estar pronta, só se pode estar no ecrã de destino; depois, em qualquer ecrã da app.
 */
export function redirecionar(segments: readonly string[], s: EstadoConta & { erro?: boolean }): RotaInicial | '/' | null {
  // Erro ao carregar a conta: o início mostra o erro e "Tentar outra vez"; nos ecrãs da app fica-se.
  if (s.erro) return segments[0] === 'entrar' || segments[0] === 'primeira-vez' ? '/' : null;
  const destino = rotaInicial(s);
  const atual = `/${segments.join('/')}`;
  if (destino === '/(tabs)/diario') return ANTES.has(segments[0] ?? '') ? destino : null;
  return atual === destino ? null : destino;
}
