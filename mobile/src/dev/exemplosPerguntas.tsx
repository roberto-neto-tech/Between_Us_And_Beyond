// Estados de exemplo das perguntas às cegas para /dev/ecra?nome=perguntas&estado=… (dados fictícios, sem backend):
// lista | lista-vazia | baralho | nossas | nossas-criar | pergunta-cegas | pergunta-escrever | pergunta-revelada | respondidas
import { traduzirErro, type Baralho as TipoBaralho, type Pergunta as TipoPergunta, type RespostaPergunta } from '../api';
import { Baralho } from '../ecras/Baralho';
import { Pergunta } from '../ecras/Pergunta';
import { Perguntas } from '../ecras/Perguntas';
import { hojeLocal } from '../lib/datas';
import { t } from '../textos';

const nada = () => {};
const EU = { nome: 'Roberto', userId: 'u-roberto' };
const PAR = { nome: 'Marina' };

/** AAAA-MM-DD de há `n` dias. */
function haDias(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

let ordem = 0;
const p = (id: string, baralho: TipoBaralho, texto: string, x: Partial<TipoPergunta> = {}): TipoPergunta => ({
  id,
  baralho,
  texto,
  posicao: ++ordem,
  publicarEm: null,
  autorId: null,
  criadaEm: '2026-12-01T09:00:00.000Z',
  ...x,
});

const PERGUNTAS: TipoPergunta[] = [
  p('d1', 'divertidas', 'Qual é a tua mania mais engraçada?'),
  p('d2', 'divertidas', 'Que música cantas sempre com a letra errada?'),
  p('d3', 'divertidas', 'Se fôssemos uma dupla de desenhos animados, quem éramos?'),
  p('d4', 'divertidas', 'Qual foi a coisa mais disparatada que já fizemos juntos?'),
  p('r1', 'romanticas', 'Em que momento percebeste que gostavas de mim?'),
  p('r2', 'romanticas', 'Que gesto pequeno meu te faz sentir em casa?'),
  p('f1', 'profundas', 'Do que tens mais orgulho em ti?'),
  p('f2', 'profundas', 'Que medo já deixaste para trás?'),
  p('u1', 'futuro', 'Como imaginas um domingo nosso daqui a dez anos?'),
  p('u2', 'futuro', 'Que tradição gostavas que começássemos este ano?'),
  p('v1', 'viagens', 'Que viagem ainda nos falta fazer?'),
  p('v2', 'viagens', 'Qual foi o melhor pequeno-almoço que tomámos fora de casa?'),
  p('p1', 'proust', 'Qual é a tua ideia de felicidade perfeita?'),
  p('p2', 'proust', 'Que talento gostavas de ter?'),
  p('n1', 'nossas', 'Onde jantamos na sexta?', { autorId: 'u-roberto', criadaEm: '2026-12-10T09:00:00.000Z' }),
  p('n2', 'nossas', 'Qual foi o nosso melhor domingo?', { autorId: 'u-roberto', criadaEm: '2026-12-11T09:00:00.000Z' }),
  p('n3', 'nossas', 'Que filme vemos a seguir, e quem escolhe as pipocas?', { autorId: 'u-marina', criadaEm: '2026-12-12T09:00:00.000Z' }),
  p('h0', 'hoje', 'O que te fez sorrir hoje?', { publicarEm: haDias(0) }),
  p('h1', 'hoje', 'Que cheiro te leva logo para a infância?', { publicarEm: haDias(1) }),
  p('h2', 'hoje', 'Que elogio nunca esqueceste?', { publicarEm: haDias(2) }),
];

const r = (id: string, minha: string | null, par: string | null | true): RespostaPergunta => {
  const de = PERGUNTAS.find((x) => x.id === id);
  return {
    perguntaId: id,
    baralho: de?.baralho ?? 'profundas',
    pergunta: de?.texto ?? 'O que aprendeste com a tua avó?',
    ativa: !!de,
    minha,
    minhaEm: minha === null ? null : '2026-12-15T21:10:00.000Z',
    parRespondeu: par !== null,
    // Como no servidor: a resposta do par só existe aqui depois de eu responder.
    parResposta: minha !== null && typeof par === 'string' ? par : null,
    parEm: null,
  };
};

const RESPOSTAS: RespostaPergunta[] = [
  r('h0', null, true),
  r(
    'd1',
    'Arrumar as canetas por cores antes de começar a trabalhar, todos os dias, sem falhar um, mesmo quando estou cheio de pressa.',
    'Falar com as plantas quando acho que ninguém está a ouvir.',
  ),
  r('d2', 'Todas as dos Xutos. Todas.', null),
  r('d3', null, true),
  r('r1', 'Quando me esperaste à chuva à porta do cinema.', 'No dia em que te riste de uma piada minha sem graça nenhuma.'),
  r('v1', 'Os Açores, de ilha em ilha, sem horários.', null),
  r('n2', 'O da praia vazia em fevereiro.', 'O do mercado e do arroz de tamboril.'),
  r('h1', 'Bolo de laranja acabado de sair do forno.', 'Terra molhada no quintal da avó.'),
  r('antiga', 'A fazer as coisas devagar e bem.', 'A nunca sair de casa sem um casaco.'),
];

const mapa = (l: RespostaPergunta[]) => new Map(l.map((x) => [x.perguntaId, x]));

export function PerguntasExemplo({ estado }: { estado: string }) {
  const hoje = hojeLocal();
  const respostas = mapa(RESPOSTAS);
  if (estado === 'lista' || estado === 'lista-vazia') {
    const vazia = estado === 'lista-vazia';
    return (
      <Perguntas
        perguntas={vazia ? [] : PERGUNTAS}
        respostas={vazia ? new Map() : respostas}
        hoje={hoje}
        par={PAR}
        fechado={false}
        aCarregar={false}
        erro={null}
        aoRecarregar={nada}
        aoAbrirPergunta={nada}
        aoAbrirBaralho={nada}
        aoVoltar={nada}
      />
    );
  }
  if (estado.startsWith('pergunta-')) {
    const revelada = estado === 'pergunta-revelada';
    const de = PERGUNTAS.find((x) => x.id === (revelada ? 'r1' : 'h0'))!;
    const resp = respostas.get(de.id);
    return (
      <Pergunta
        pergunta={{ texto: de.texto, origem: revelada ? t('perguntas_b_romanticas') : t('perguntas_hoje') }}
        minha={resp?.minha ?? null}
        parRespondeu={resp?.parRespondeu ?? false}
        parResposta={resp?.parResposta ?? null}
        eu={EU}
        par={PAR}
        podeResponder
        retirada={false}
        aCarregar={false}
        erro={null}
        aoRecarregar={nada}
        aoGuardar={async () => {}}
        erroDe={traduzirErro}
        aoVoltar={nada}
        inicial={estado === 'pergunta-escrever' ? { texto: 'O teu bilhete no bolso do casaco. Li-o três vezes no comboio' } : undefined}
      />
    );
  }
  return (
    <Baralho
      lista={estado === 'respondidas' ? 'respondidas' : estado.startsWith('nossas') ? 'nossas' : 'divertidas'}
      perguntas={PERGUNTAS}
      respostas={respostas}
      hoje={hoje}
      eu={EU}
      par={PAR}
      fechado={false}
      aCarregar={false}
      erro={null}
      aoRecarregar={nada}
      aoAbrir={nada}
      aoCriar={async () => {}}
      aoApagar={async () => {}}
      erroDe={traduzirErro}
      aoVoltar={nada}
      criarInicial={estado === 'nossas-criar' ? 'Que tradição só nossa gostavas de manter?' : undefined}
    />
  );
}
