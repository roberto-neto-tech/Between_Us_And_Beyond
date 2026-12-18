import type { Api } from './api';
import { apiSupabase } from './supabase';

export type { Api } from './api';
export * from './tipos';
export { ErroApp, traduzirErro } from './erros';

// A demonstração (EXPO_PUBLIC_DEMO=1) não precisa de rede nem de conta. O `require` fica dentro da
// condição para a app das lojas não levar a demonstração nem as fotos dela (assets/demo).
export const api: Api =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  process.env.EXPO_PUBLIC_DEMO === '1' ? (require('./demo') as typeof import('./demo')).apiDemo : apiSupabase;
