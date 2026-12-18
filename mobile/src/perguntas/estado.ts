// Regras das perguntas às cegas, sem ecrã nem rede: o estado de cada pergunta, o que já se vê hoje
// (na data do telemóvel) e as contas de cada baralho.
import type { Baralho, Pergunta, RespostaPergunta } from '../api';

export type EstadoPergunta = 'por_responder' | 'a_espera' | 'par_respondeu' | 'reveladas';

/** Os baralhos pela ordem em que aparecem. O `hoje` vem no fim, como "Perguntas de outros dias". */
export const ORDEM_BARALHOS: readonly Baralho[] = ['divertidas', 'romanticas', 'profundas', 'futuro', 'viagens', 'proust', 'nossas', 'hoje'];

/** O que a rota de um baralho aceita: um baralho ou a lista das minhas respostas. */
export type ListaPerguntas = Baralho | 'respondidas';

export function eListaPerguntas(s: string | undefined): s is ListaPerguntas {
  return s === 'respondidas' || (ORDEM_BARALHOS as readonly string[]).includes(s ?? '');
}

export function estadoDe(r: RespostaPergunta | undefined): EstadoPergunta {
  const respondi = !!r && r.minha !== null;
  const parRespondeu = !!r && r.parRespondeu;
  if (respondi) return parRespondeu ? 'reveladas' : 'a_espera';
  return parRespondeu ? 'par_respondeu' : 'por_responder';
}

/**
 * O servidor já manda a pergunta de amanhã (conta em UTC); aqui vale a data do telemóvel (`hoje`,
 * AAAA-MM-DD): uma pergunta com data só se vê a partir desse dia.
 */
export function visivelHoje(p: Pergunta, hoje: string): boolean {
  return p.publicarEm == null || p.publicarEm <= hoje;
}

export function perguntaDeHoje(lista: Pergunta[], hoje: string): Pergunta | null {
  return lista.find((p) => p.baralho === 'hoje' && p.publicarEm === hoje) ?? null;
}

/**
 * As perguntas de um baralho, pela ordem em que se mostram: pela posição (e, nas nossas, pela
 * criação). Em `hoje` só as de dias passados, da mais recente para a mais antiga: a de hoje tem o
 * seu cartão no topo de Perguntas.
 */
export function perguntasDoBaralho(b: Baralho, perguntas: Pergunta[], hoje: string): Pergunta[] {
  if (b === 'hoje') {
    return perguntas
      .filter((p) => p.baralho === 'hoje' && p.publicarEm != null && p.publicarEm < hoje)
      .sort((x, y) => (x.publicarEm! < y.publicarEm! ? 1 : x.publicarEm! > y.publicarEm! ? -1 : 0));
  }
  return perguntas
    .filter((p) => p.baralho === b && visivelHoje(p, hoje))
    .sort((x, y) => x.posicao - y.posicao || (x.criadaEm < y.criadaEm ? -1 : x.criadaEm > y.criadaEm ? 1 : 0));
}

export function resumoBaralho(
  b: Baralho,
  perguntas: Pergunta[],
  respostas: Map<string, RespostaPergunta>,
  hoje: string,
): { total: number; respondidasPelosDois: number; parEsperaPorMim: boolean } {
  const estados = perguntasDoBaralho(b, perguntas, hoje).map((p) => estadoDe(respostas.get(p.id)));
  return {
    total: estados.length,
    respondidasPelosDois: estados.filter((e) => e === 'reveladas').length,
    parEsperaPorMim: estados.includes('par_respondeu'),
  };
}

/** As perguntas com a minha resposta (também as retiradas entretanto), pela ordem em que vêm: a mais recente primeiro. */
export function respondidas(respostas: Map<string, RespostaPergunta>): RespostaPergunta[] {
  return [...respostas.values()].filter((r) => r.minha !== null);
}

/** O início de uma resposta numa linha só, cortado numa palavra, com reticências se houver mais. */
export function inicioDe(texto: string, max = 80): string {
  const limpo = texto.replace(/\s+/g, ' ').trim();
  if (limpo.length <= max) return limpo;
  const corte = limpo.slice(0, max);
  const espaco = corte.lastIndexOf(' ');
  return `${(espaco > max / 2 ? corte.slice(0, espaco) : corte).replace(/[\s.,;:!?]+$/, '')}…`;
}
