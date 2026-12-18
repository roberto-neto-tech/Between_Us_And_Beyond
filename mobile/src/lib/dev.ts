/** Rotas de desenvolvimento (`/dev/*`): em dev ou num export com EXPO_PUBLIC_CATALOGO=1. */
export const DEV_ATIVO = __DEV__ || process.env.EXPO_PUBLIC_CATALOGO === '1';
