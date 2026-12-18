// Validações dos campos de entrada (puro, testado em validar.test.ts).
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const emailValido = (email: string) => EMAIL.test(email.trim());

/** O código do email tem 6 dígitos: ignora tudo o resto (espaços, hífenes de colar). */
export const normalizarCodigoEmail = (s: string) => s.replace(/\D/g, '').slice(0, 6);
export const codigoEmailCompleto = (s: string) => /^\d{6}$/.test(s);

/** O código do espaço tem 6 caracteres: aceita minúsculas, espaços e hífenes. */
export const normalizarCodigoEspaco = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const codigoEspacoCompleto = (s: string) => s.length === 6;

export const NOME_MAX = 40;
export const nomeLimpo = (s: string) => s.trim().slice(0, NOME_MAX);
