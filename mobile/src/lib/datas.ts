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

/** "2026-11-28" -> "28 nov" no ano de `hoje`; "28 nov 2025" nos outros anos. */
export function diaCurto(dia: string, hoje: string): string {
  const curto = formatarDia(dia);
  return dia.slice(0, 4) === hoje.slice(0, 4) ? curto : `${curto} ${dia.slice(0, 4)}`;
}

/** "2026-11-28" -> "28 de novembro de 2026" */
export function diaPorExtenso(dia: string): string {
  const [a, m, d] = partes(dia);
  return `${d} de ${MESES[m - 1].toLocaleLowerCase('pt-PT')} de ${a}`;
}

/** Campo de data enquanto se escreve: só algarismos (máx. 8), com "/" depois do dia e do mês. */
export function mascaraData(texto: string): string {
  const n = texto.replace(/\D/g, '').slice(0, 8);
  // Uma barra escrita logo a seguir ao dia ou ao mês fica (apagar a barra também funciona).
  const barra = /\D$/.test(texto) && (n.length === 2 || n.length === 4) ? '/' : '';
  if (n.length <= 2) return n + barra;
  if (n.length <= 4) return `${n.slice(0, 2)}/${n.slice(2)}${barra}`;
  return `${n.slice(0, 2)}/${n.slice(2, 4)}/${n.slice(4)}`;
}

/** "28/11/2026" -> "2026-11-28"; null se não for uma data que existe. */
export function lerData(texto: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim());
  if (!m) return null;
  const [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (a < 1000 || mes < 1 || mes > 12 || d < 1) return null;
  const ultimo = new Date(Date.UTC(a, mes, 0)).getUTCDate();
  if (d > ultimo) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

/** "2026-11-28" -> "28/11/2026" (para o campo de data). */
export function paraCampoData(dia: string): string {
  const [a, m, d] = dia.split('-');
  return `${d}/${m}/${a}`;
}

/** Campo de hora enquanto se escreve: só algarismos (máx. 4), com ":" depois das horas. */
export function mascaraHora(texto: string): string {
  const n = texto.replace(/\D/g, '').slice(0, 4);
  const dois = /\D$/.test(texto) && n.length === 2 ? ':' : '';
  if (n.length <= 2) return n + dois;
  return `${n.slice(0, 2)}:${n.slice(2)}`;
}

/** "21:00" -> "21:00"; null se não for uma hora (00:00 a 23:59). */
export function lerHora(texto: string): string | null {
  const m = /^(\d{2}):(\d{2})$/.exec(texto.trim());
  if (!m) return null;
  return Number(m[1]) <= 23 && Number(m[2]) <= 59 ? `${m[1]}:${m[2]}` : null;
}
