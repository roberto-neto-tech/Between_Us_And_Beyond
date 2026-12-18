import { ErroApp } from './erros';

// Erros do Supabase Auth no código por email que têm texto próprio na app.
// Os outros (rede, desconhecidos) seguem o tratamento geral (`falhar` em supabase.ts).
type ErroAuth = { code?: unknown; status?: unknown; message?: unknown };

const ler = (e: unknown): { code: string; status: number; message: string } => {
  const x = (e && typeof e === 'object' ? e : {}) as ErroAuth;
  return { code: String(x.code ?? ''), status: Number(x.status ?? 0), message: String(x.message ?? '') };
};

function muitosPedidos(e: unknown): boolean {
  const { code, status, message } = ler(e);
  return /rate_limit/.test(code) || status === 429 || /rate limit|only request this after/i.test(message);
}

export function erroAoEnviarCodigo(e: unknown): ErroApp | null {
  return muitosPedidos(e) ? new ErroApp('muitos_pedidos') : null;
}

export function erroAoConfirmarCodigo(e: unknown): ErroApp | null {
  if (muitosPedidos(e)) return new ErroApp('muitos_pedidos');
  const { code, message } = ler(e);
  if (code === 'otp_expired' || code === 'invalid_otp' || /token has expired or is invalid|invalid otp/i.test(message)) {
    return new ErroApp('codigo_errado');
  }
  return null;
}
