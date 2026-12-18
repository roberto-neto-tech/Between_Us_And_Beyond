import type { Pergunta, RespostaPergunta } from '../api';
import { estadoDe, inicioDe, ORDEM_BARALHOS, perguntaDeHoje, perguntasDoBaralho, respondidas, resumoBaralho, visivelHoje } from './estado';

const p = (id: string, x: Partial<Pergunta> = {}): Pergunta => ({
  id,
  baralho: 'divertidas',
  texto: `Pergunta ${id}`,
  posicao: 0,
  publicarEm: null,
  autorId: null,
  criadaEm: '2026-12-01T09:00:00.000Z',
  ...x,
});
const r = (perguntaId: string, x: Partial<RespostaPergunta> = {}): RespostaPergunta => ({
  perguntaId,
  baralho: 'divertidas',
  pergunta: `Pergunta ${perguntaId}`,
  ativa: true,
  minha: null,
  minhaEm: null,
  parRespondeu: false,
  parResposta: null,
  parEm: null,
  ...x,
});
const mapa = (...l: RespostaPergunta[]) => new Map(l.map((x) => [x.perguntaId, x]));

describe('estadoDe', () => {
  it('sem resposta nenhuma: por responder', () => {
    expect(estadoDe(undefined)).toBe('por_responder');
    expect(estadoDe(r('a'))).toBe('por_responder');
  });
  it('só eu: à espera', () => {
    expect(estadoDe(r('a', { minha: 'x' }))).toBe('a_espera');
  });
  it('só o par: par respondeu', () => {
    expect(estadoDe(r('a', { parRespondeu: true }))).toBe('par_respondeu');
  });
  it('os dois: reveladas', () => {
    expect(estadoDe(r('a', { minha: 'x', parRespondeu: true, parResposta: 'y' }))).toBe('reveladas');
  });
});

describe('pergunta de hoje', () => {
  const de20 = p('h20', { baralho: 'hoje', publicarEm: '2026-12-20' });
  const de21 = p('h21', { baralho: 'hoje', publicarEm: '2026-12-21' });

  // Lisboa, 23:30 de 20/12: o servidor (UTC + 1 dia) já manda a de 21, mas o telemóvel ainda não a mostra.
  it('pergunta_de_hoje_usa_data_local', () => {
    const lista = [de21, de20];
    expect(perguntaDeHoje(lista, '2026-12-20')).toBe(de20);
    expect(visivelHoje(de21, '2026-12-20')).toBe(false);
    expect(visivelHoje(de20, '2026-12-20')).toBe(true);
    // À 00:05 de 21/12 já aparece, e a de 20 passa para "outros dias".
    expect(perguntaDeHoje(lista, '2026-12-21')).toBe(de21);
    expect(visivelHoje(de21, '2026-12-21')).toBe(true);
    expect(perguntasDoBaralho('hoje', lista, '2026-12-21')).toEqual([de20]);
  });

  it('sem pergunta para o dia: null; sem data é sempre visível', () => {
    expect(perguntaDeHoje([de21], '2026-12-20')).toBeNull();
    expect(perguntaDeHoje([p('x', { publicarEm: '2026-12-20' })], '2026-12-20')).toBeNull();
    expect(visivelHoje(p('x'), '2026-12-20')).toBe(true);
  });

  it('"outros dias" não traz a de hoje nem a de amanhã, da mais recente para a mais antiga', () => {
    const de18 = p('h18', { baralho: 'hoje', publicarEm: '2026-12-18' });
    const de19 = p('h19', { baralho: 'hoje', publicarEm: '2026-12-19' });
    expect(perguntasDoBaralho('hoje', [de18, de19, de20, de21], '2026-12-20').map((x) => x.id)).toEqual(['h19', 'h18']);
  });
});

describe('resumoBaralho', () => {
  const lista = [p('a'), p('b'), p('c'), p('v', { baralho: 'viagens' })];

  it('conta as respondidas pelos dois e diz se o par espera por mim', () => {
    const respostas = mapa(
      r('a', { minha: 'x', parRespondeu: true, parResposta: 'y' }),
      r('b', { minha: 'x' }),
      r('v', { baralho: 'viagens', minha: 'x', parRespondeu: true, parResposta: 'y' }),
    );
    expect(resumoBaralho('divertidas', lista, respostas, '2026-12-20')).toEqual({ total: 3, respondidasPelosDois: 1, parEsperaPorMim: false });
    respostas.set('c', r('c', { parRespondeu: true }));
    expect(resumoBaralho('divertidas', lista, respostas, '2026-12-20')).toEqual({ total: 3, respondidasPelosDois: 1, parEsperaPorMim: true });
    expect(resumoBaralho('viagens', lista, respostas, '2026-12-20')).toEqual({ total: 1, respondidasPelosDois: 1, parEsperaPorMim: false });
  });

  it('"hoje" conta só as de dias passados', () => {
    const dias = ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21'].map((d) => p(d, { baralho: 'hoje', publicarEm: d }));
    const respostas = mapa(r('2026-12-19', { minha: 'x', parRespondeu: true, parResposta: 'y' }), r('2026-12-20', { parRespondeu: true }));
    // A de hoje (o par espera por mim) está no cartão do topo, não neste baralho.
    expect(resumoBaralho('hoje', dias, respostas, '2026-12-20')).toEqual({ total: 2, respondidasPelosDois: 1, parEsperaPorMim: false });
  });
});

describe('listas', () => {
  it('a ordem dos baralhos é a da lista', () => {
    expect(ORDEM_BARALHOS).toEqual(['divertidas', 'romanticas', 'profundas', 'futuro', 'viagens', 'proust', 'nossas', 'hoje']);
  });

  it('um baralho fica pela posição, venha como vier do servidor', () => {
    const lista = [p('2', { posicao: 2 }), p('v', { baralho: 'viagens' }), p('1', { posicao: 1 })];
    expect(perguntasDoBaralho('divertidas', lista, '2026-12-20').map((x) => x.id)).toEqual(['1', '2']);
  });

  it('respondidas: só as que têm a minha resposta, ativas ou não, pela ordem em que vêm', () => {
    const respostas = mapa(r('a', { minha: 'x', ativa: false }), r('b', { parRespondeu: true }), r('c', { minha: 'z' }));
    expect(respondidas(respostas).map((x) => x.perguntaId)).toEqual(['a', 'c']);
  });

  it('inicioDe corta numa palavra e põe reticências', () => {
    expect(inicioDe('Curto.', 20)).toBe('Curto.');
    expect(inicioDe('Os Açores, de ilha em ilha, sem horários.', 20)).toBe('Os Açores, de ilha…');
    expect(inicioDe('  uma\nlinha  só ', 20)).toBe('uma linha só');
  });
});
