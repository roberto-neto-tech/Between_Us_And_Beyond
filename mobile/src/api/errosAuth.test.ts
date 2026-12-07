import { ErroApp } from './erros';
import { erroAoConfirmarCodigo, erroAoEnviarCodigo } from './errosAuth';

const auth = (code: string | undefined, message: string, status?: number) => Object.assign(new Error(message), { code, status, name: 'AuthApiError' });

describe('erros do código por email', () => {
  it('código expirado ou errado → codigo_errado', () => {
    for (const e of [
      auth('otp_expired', 'Token has expired or is invalid', 403),
      auth(undefined, 'Token has expired or is invalid', 403),
      auth('invalid_otp', 'Invalid OTP', 400),
    ]) {
      const r = erroAoConfirmarCodigo(e);
      expect(r).toBeInstanceOf(ErroApp);
      expect(r?.codigo).toBe('codigo_errado');
    }
  });

  it('pedidos a mais → muitos_pedidos', () => {
    for (const e of [
      auth('over_email_send_rate_limit', 'Email rate limit exceeded', 429),
      auth(undefined, 'For security purposes, you can only request this after 42 seconds.', 429),
      auth('over_request_rate_limit', 'Request rate limit reached', 429),
    ]) {
      expect(erroAoEnviarCodigo(e)?.codigo).toBe('muitos_pedidos');
      expect(erroAoConfirmarCodigo(e)?.codigo).toBe('muitos_pedidos');
    }
  });

  it('outros erros (rede, desconhecidos) ficam para o tratamento geral', () => {
    expect(erroAoConfirmarCodigo(new Error('Network request failed'))).toBeNull();
    expect(erroAoEnviarCodigo(auth('unexpected_failure', 'Database error', 500))).toBeNull();
  });
});
