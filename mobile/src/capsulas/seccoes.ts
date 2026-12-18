// As cápsulas do tempo arrumadas para a lista (Nós → Cápsulas) e as datas em que uma pode abrir.
// A lista nunca usa a carta (`texto`): só títulos, nomes e datas.
import type { Capsula } from '../api';
import { diaPorExtenso } from '../lib/datas';
import { t } from '../textos';

export type SeccoesCapsulas = {
  /** Para mim, o dia já chegou e ainda não a abri. */
  paraAbrir: Capsula[];
  /** Para mim, ainda não é o dia. */
  fechadas: Capsula[];
  /** Para mim, já abertas (da mais recente para a mais antiga). */
  abertas: Capsula[];
  /** As que escrevi: primeiro as que ninguém abriu (pela data em que abrem), depois as abertas. */
  escritas: Capsula[];
};

const porData = (a: Capsula, b: Capsula) => a.abreEm.localeCompare(b.abreEm) || a.criadaEm.localeCompare(b.criadaEm);
const porAbertura = (a: Capsula, b: Capsula) => (b.abertaEm ?? '').localeCompare(a.abertaEm ?? '');

/** Cada cápsula fica numa só secção; as que não são minhas nem para mim ficam de fora. */
export function seccoesCapsulas(lista: Capsula[], eu: string): SeccoesCapsulas {
  const paraMim = lista.filter((c) => c.destinatarioId === eu && c.autorId !== eu);
  const escritas = lista.filter((c) => c.autorId === eu);
  return {
    paraAbrir: paraMim.filter((c) => c.pronta && !c.abertaEm).sort(porData),
    fechadas: paraMim.filter((c) => !c.pronta && !c.abertaEm).sort(porData),
    abertas: paraMim.filter((c) => !!c.abertaEm).sort(porAbertura),
    escritas: [...escritas.filter((c) => !c.abertaEm).sort(porData), ...escritas.filter((c) => !!c.abertaEm).sort(porAbertura)],
  };
}

/** "Abre a 14 de fevereiro de 2027" */
export function textoAbre(c: Pick<Capsula, 'abreEm'>): string {
  return t('capsulas_abre', { data: diaPorExtenso(c.abreEm) });
}

/**
 * Uma cápsula minha que quem a recebe já pode abrir. É o servidor que o diz, no fuso de quem recebe:
 * deixa de ser `editavel` quando lá chega o dia (a data do meu telemóvel pode ir um dia à frente ou atrás).
 * Sem destinatário, ninguém a vai abrir.
 */
export function jaPodeSerAberta(c: Pick<Capsula, 'destinatarioId' | 'editavel' | 'abertaEm'>): boolean {
  return c.abertaEm === null && c.destinatarioId !== null && !c.editavel;
}

/** O dia (AAAA-MM-DD, na data do telemóvel) de um instante ISO. */
export function diaLocalDe(iso: string): string {
  return paraDia(new Date(iso));
}

/** "Aberta a 21 de novembro de 2026" (o dia em que foi aberta, na data do telemóvel). */
export function textoAberta(abertaEm: string): string {
  return t('capsulas_aberta_a', { data: diaPorExtenso(diaLocalDe(abertaEm)) });
}

const dois = (n: number) => String(n).padStart(2, '0');
const paraDia = (d: Date) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;

/** Uma cápsula abre de amanhã a daqui a 10 anos, contados na data de quem escreve (como `write_capsule`). */
export function limitesDeAbertura(hoje: string): { min: string; max: string } {
  const [a, m, d] = hoje.split('-').map(Number);
  // 29 de fevereiro + 10 anos = 28 de fevereiro, como no servidor.
  const ultimo = new Date(a + 10, m, 0).getDate();
  return { min: paraDia(new Date(a, m - 1, d + 1)), max: `${a + 10}-${dois(m)}-${dois(Math.min(d, ultimo))}` };
}
