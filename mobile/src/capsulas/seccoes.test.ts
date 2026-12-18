import type { Capsula } from '../api';
import { limitesDeAbertura, seccoesCapsulas, textoAbre } from './seccoes';

const EU = 'u-roberto';
const PAR = 'u-marina';
const capsula = (id: string, x: Partial<Capsula>): Capsula => ({
  id,
  autorId: PAR,
  destinatarioId: EU,
  titulo: `Cápsula ${id}`,
  texto: null,
  abreEm: '2027-02-14',
  abertaEm: null,
  criadaEm: '2026-12-01T09:00:00.000Z',
  pronta: false,
  editavel: false,
  ...x,
});

// Como nos dados de exemplo: para mim, uma pronta por abrir, uma fechada e uma já aberta; minhas, uma
// que o par já abriu, uma que ainda dá para mudar e uma cujo destinatário apagou a conta.
const K1 = capsula('k1', { abreEm: '2026-12-17', pronta: true, texto: 'Já chegou do servidor.' });
const K2 = capsula('k2', {});
const K3 = capsula('k3', { abreEm: '2026-11-20', pronta: true, abertaEm: '2026-11-21T08:00:00.000Z', texto: 'Aberta.' });
const K4 = capsula('k4', { autorId: EU, destinatarioId: PAR, abreEm: '2026-12-01', abertaEm: '2026-12-02T08:00:00.000Z', texto: 'Minha, aberta.' });
const K5 = capsula('k5', { autorId: EU, destinatarioId: PAR, abreEm: '2027-06-01', texto: 'Minha, fechada.', editavel: true });
const K6 = capsula('k6', { autorId: EU, destinatarioId: null, abreEm: '2027-03-01', texto: 'Ficou comigo.' });

describe('seccoesCapsulas', () => {
  it('as 4 secções: para abrir, fechadas, abertas e as que escrevi', () => {
    const s = seccoesCapsulas([K5, K3, K1, K6, K2, K4], EU);
    expect(s.paraAbrir.map((c) => c.id)).toEqual(['k1']);
    expect(s.fechadas.map((c) => c.id)).toEqual(['k2']);
    expect(s.abertas.map((c) => c.id)).toEqual(['k3']);
    // Primeiro as que ainda ninguém abriu, pela data em que abrem; depois as já abertas.
    expect(s.escritas.map((c) => c.id)).toEqual(['k6', 'k5', 'k4']);
  });

  it('cada cápsula fica numa só secção; as do par para outra pessoa não aparecem', () => {
    const alheia = capsula('k9', { autorId: PAR, destinatarioId: 'u-outro' });
    const s = seccoesCapsulas([K1, K2, K3, K4, K5, K6, alheia], EU);
    const todas = [...s.paraAbrir, ...s.fechadas, ...s.abertas, ...s.escritas].map((c) => c.id);
    expect(todas.sort()).toEqual(['k1', 'k2', 'k3', 'k4', 'k5', 'k6']);
  });

  it('as abertas, da mais recente para a mais antiga; as fechadas, a que abre primeiro em cima', () => {
    const antiga = capsula('k7', { pronta: true, abertaEm: '2026-10-01T08:00:00.000Z' });
    const cedo = capsula('k8', { abreEm: '2027-01-02' });
    const s = seccoesCapsulas([antiga, K2, K3, cedo], EU);
    expect(s.abertas.map((c) => c.id)).toEqual(['k3', 'k7']);
    expect(s.fechadas.map((c) => c.id)).toEqual(['k8', 'k2']);
  });

  it('lista vazia: quatro secções vazias', () => {
    expect(seccoesCapsulas([], EU)).toEqual({ paraAbrir: [], fechadas: [], abertas: [], escritas: [] });
  });
});

describe('textoAbre', () => {
  it('"Abre a 14 de fevereiro de 2027"', () => {
    expect(textoAbre(K2)).toBe('Abre a 14 de fevereiro de 2027');
  });
});

describe('limitesDeAbertura', () => {
  it('de amanhã a daqui a 10 anos, na data do telemóvel', () => {
    expect(limitesDeAbertura('2026-12-18')).toEqual({ min: '2026-12-19', max: '2036-12-18' });
    expect(limitesDeAbertura('2026-12-31').min).toBe('2027-01-01');
  });

  it('a 29 de fevereiro, 10 anos depois é 28 de fevereiro (como no servidor)', () => {
    expect(limitesDeAbertura('2028-02-29')).toEqual({ min: '2028-03-01', max: '2038-02-28' });
  });
});
