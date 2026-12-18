// Contas das contagens (dias que faltam, próxima ocorrência, aniversário): só datas AAAA-MM-DD, sem
// horas nem fusos. `hoje` vem sempre de fora (`hojeLocal()` nos ecrãs).
import type { CategoriaObjetivo, Contagem } from '../api';
import { diasAtras } from '../lib/datas';
import { t } from '../textos';

/** O dia `d`/`m` no ano `a`; 29 de fevereiro num ano comum passa a 1 de março. */
function noAno(a: number, m: number, d: number): string {
  return new Date(Date.UTC(a, m - 1, d)).toISOString().slice(0, 10);
}

/** A primeira ocorrência anual de `dia` que não seja antes de `hoje`. */
function ocorrenciaAnual(dia: string, hoje: string): string {
  const [, m, d] = dia.split('-').map(Number);
  const ano = Number(hoje.slice(0, 4));
  const esteAno = noAno(ano, m, d);
  return esteAno >= hoje ? esteAno : noAno(ano + 1, m, d);
}

/**
 * O dia por que se espera: a própria data enquanto não passar; depois, numa contagem anual, a
 * ocorrência seguinte. Null se já passou e não se repete.
 */
export function proximaData(c: Pick<Contagem, 'dia' | 'anual'>, hoje: string): string | null {
  if (c.dia >= hoje) return c.dia;
  return c.anual ? ocorrenciaAnual(c.dia, hoje) : null;
}

/** Dias inteiros de `hoje` até `dia` (negativo = já passou). */
export function diasAte(dia: string, hoje: string): number {
  // `|| 0`: sem isto, no próprio dia dava -0.
  return -diasAtras(dia, hoje) || 0;
}

/** "É hoje ❤", "É amanhã" ou "Faltam N dias". */
export function textoContagem(n: number): string {
  if (n === 0) return t('contagens_hoje');
  if (n === 1) return t('contagens_amanha');
  return t('contagens_faltam', { n });
}

/**
 * O próximo aniversário do início da relação: o dia, quantos anos fazem e quantos dias faltam. O
 * dia em que tudo começou não conta como aniversário (`anos` é sempre 1 ou mais).
 */
export function aniversario(inicio: string | null, hoje: string): { dia: string; anos: number; dias: number } | null {
  if (!inicio) return null;
  const [a, m, d] = inicio.split('-').map(Number);
  const primeiro = noAno(a + 1, m, d);
  const dia = primeiro >= hoje ? primeiro : ocorrenciaAnual(inicio, hoje);
  return { dia, anos: Number(dia.slice(0, 4)) - a, dias: diasAte(dia, hoje) };
}

/** "Fazem hoje 3 anos ❤", "É amanhã: fazem 3 anos" ou "Faltam N dias para fazerem 3 anos". */
export function textoAniversario(a: { anos: number; dias: number }): string {
  const anos = a.anos === 1 ? t('contagens_um_ano') : t('contagens_anos', { n: a.anos });
  if (a.dias === 0) return t('contagens_aniversario_hoje', { anos });
  if (a.dias === 1) return t('contagens_aniversario_amanha', { anos });
  return t('contagens_aniversario_faltam', { n: a.dias, anos });
}

/**
 * Separa as contagens por chegar (da mais próxima para a mais distante) das que já passaram e não
 * se repetem (da mais recente para a mais antiga).
 */
export function ordenarContagens(
  lista: Contagem[],
  hoje: string,
): { proximas: { c: Contagem; dia: string; dias: number }[]; passadas: Contagem[] } {
  const proximas: { c: Contagem; dia: string; dias: number }[] = [];
  const passadas: Contagem[] = [];
  for (const c of lista) {
    const dia = proximaData(c, hoje);
    if (dia === null) passadas.push(c);
    else proximas.push({ c, dia, dias: diasAte(dia, hoje) });
  }
  proximas.sort((x, y) => x.dia.localeCompare(y.dia));
  passadas.sort((x, y) => y.dia.localeCompare(x.dia));
  return { proximas, passadas };
}

/** "3 anos juntos": o nome do aniversário automático quando aparece ao lado das outras contagens. */
export function tituloAniversario(anos: number): string {
  return t('contagens_aniversario_juntos', { anos: anos === 1 ? t('contagens_um_ano') : t('contagens_anos', { n: anos }) });
}

/**
 * A contagem que chega primeiro, para o cartão de Nós: a mais próxima das guardadas ou o aniversário
 * automático (que ganha no mesmo dia). Null se não há nenhuma por chegar.
 */
export function proximaContagemDe(lista: Contagem[], inicio: string | null, hoje: string): { titulo: string; emoji: string | null; dias: number } | null {
  const primeira = ordenarContagens(lista, hoje).proximas[0];
  const anos = aniversario(inicio, hoje);
  if (anos && (!primeira || anos.dias <= primeira.dias)) return { titulo: tituloAniversario(anos.anos), emoji: null, dias: anos.dias };
  return primeira ? { titulo: primeira.c.titulo, emoji: primeira.c.emoji, dias: primeira.dias } : null;
}

/** A categoria com que um objetivo cumprido abre o editor de momentos (das `SUGESTOES_CATEGORIA`). */
export function categoriaDoMomento(c: CategoriaObjetivo): string {
  if (c === 'viagem') return 'Viagem';
  if (c === 'encontros') return 'Data especial';
  if (c === 'casa') return 'Casa';
  return '';
}
