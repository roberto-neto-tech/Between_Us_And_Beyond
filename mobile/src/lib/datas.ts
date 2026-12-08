import { t } from '../textos';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const dois = (n: number) => String(n).padStart(2, '0');

/** Data de hoje (AAAA-MM-DD) no fuso do aparelho. */
export function hojeLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

function partes(dia: string): [number, number, number] {
  const [a, m, d] = dia.split('-').map(Number);
  return [a, m, d];
}

/** Dias inteiros entre `dia` e `hoje` (positivo = no passado). Independente de horário de verão. */
export function diasAtras(dia: string, hoje: string): number {
  const [a1, m1, d1] = partes(dia);
  const [a2, m2, d2] = partes(hoje);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86400000);
}

/** Pode escrever do próprio dia até 7 dias para trás; nunca no futuro. */
export function podeEscrever(dia: string, hoje: string): boolean {
  const n = diasAtras(dia, hoje);
  return n >= 0 && n <= 7;
}

export function fusoAparelho(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** "2026-12-05" -> "5 dez" */
export function formatarDia(dia: string): string {
  const [, m, d] = partes(dia);
  return `${d} ${MESES_CURTOS[m - 1]}`;
}

/** "2026-12-05" -> "Dezembro 2026" */
export function mesAno(dia: string): string {
  const [a, m] = partes(dia);
  return `${MESES[m - 1]} ${a}`;
}

/** "Hoje · 8 dez", "Ontem · 7 dez" ou "6 dez". */
export function rotuloDia(dia: string, hoje: string): string {
  const n = diasAtras(dia, hoje);
  const curto = formatarDia(dia);
  if (n === 0) return t('diario_hoje', { dia: curto });
  if (n === 1) return t('diario_ontem', { dia: curto });
  return curto;
}
