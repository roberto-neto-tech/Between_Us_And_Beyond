import type { Api } from './api';
import { apiDemo } from './demo';
import { apiSupabase } from './supabase';

export type { Api } from './api';
export * from './tipos';
export { ErroApp, traduzirErro } from './erros';

// A demonstração (Task 16) não precisa de rede nem de conta.
export const api: Api = process.env.EXPO_PUBLIC_DEMO === '1' ? apiDemo : apiSupabase;
