// Modo demonstração (EXPO_PUBLIC_DEMO=1): a `Api` em memória, sem rede nem conta, com um casal
// fictício (a Rita, que é quem tem a app aberta, e o Tiago). Serve para os screenshots das lojas
// (store/screenshots.mjs) e para mostrar a app a alguém. Nada daqui é de pessoas reais: os textos
// são inventados e as fotos de assets/demo são desenhadas por store/fotos-demo.mjs.
// O que se escreve fica só na memória e desaparece ao fechar a app.
import { Image, type ImageSourcePropType } from 'react-native';
import { hojeLocal, podeEscrever } from '../lib/datas';
import type { Api } from './api';
import { ErroApp } from './erros';
import { limparContagem, limparObjetivo } from '../objetivos/validar';
import { baralhoParaBd, categoriaParaBd, tratamentoParaBd } from './mapeadores';
import type { Baralho, Capsula, CategoriaObjetivo, Contagem, DiaDiario, Espaco, Momento, Objetivo, Perfil, Pergunta, RespostaPergunta } from './tipos';

export const DEMO_EU = 'demo-rita';
export const DEMO_PAR = 'demo-tiago';
const ESPACO_ID = 'demo-espaco';
/** O mesmo limite de `diary_days` no servidor. */
const POR_PAGINA = 40;
const MAX_TEXTO = 2000;
/** Os mesmos limites de `questions` (pergunta nossa) e `answer_question` no servidor. */
const MAX_PERGUNTA_NOSSA = 200;
const MAX_RESPOSTA = 1000;
/** Os mesmos limites de `write_capsule` no servidor. */
const MAX_TITULO_CAPSULA = 60;
const MAX_CARTA = 5000;
const ANOS_CAPSULA = 10;

const FOTOS: Record<string, ImageSourcePropType> = {
  'demo/por-do-sol.jpg': require('../../assets/demo/por-do-sol.jpg'),
  'demo/praia.jpg': require('../../assets/demo/praia.jpg'),
  'demo/serra.jpg': require('../../assets/demo/serra.jpg'),
  'demo/lago.jpg': require('../../assets/demo/lago.jpg'),
  'demo/noite.jpg': require('../../assets/demo/noite.jpg'),
  'demo/trilho.jpg': require('../../assets/demo/trilho.jpg'),
  'demo/campo.jpg': require('../../assets/demo/campo.jpg'),
};

/** O endereço de uma foto incluída na app (na web o `require` já dá o endereço; no telemóvel, um número). */
function uriDe(fonte: ImageSourcePropType): string {
  const f: unknown = fonte;
  if (typeof f === 'string') return f;
  if (typeof f === 'object' && f !== null && 'uri' in f && typeof f.uri === 'string') return f.uri;
  const resolver = (Image as { resolveAssetSource?: (x: ImageSourcePropType) => { uri?: string } | null }).resolveAssetSource;
  return resolver?.(fonte)?.uri ?? `demo:${String(f)}`;
}

/** `hoje` menos `n` dias (AAAA-MM-DD). */
function haDias(hoje: string, n: number): string {
  const [a, m, d] = hoje.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d - n)).toISOString().slice(0, 10);
}

/** O mesmo dia, `n` anos antes (29 de fevereiro passa a 1 de março). */
function anosAntes(dia: string, n: number): string {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(Date.UTC(a - n, m - 1, d)).toISOString().slice(0, 10);
}

type Linha = { dia: string; eu: string | null; par: string | null };

// [há quantos dias, a Rita, o Tiago]. Hoje e há 5 dias, o Tiago já escreveu e a Rita ainda não:
// são os 2 dias às cegas.
const DIARIO: [number, string | null, string | null][] = [
  [0, null, 'Deixaste um bilhete no meu casaco e só o encontrei no comboio. Fui o caminho todo a sorrir.'],
  [1, 'Fizeste o jantar sem eu pedir, e ainda guardaste a última fatia de bolo para mim.', 'Adormeceste a meio do filme, com os pés em cima de mim. Não me mexi até ao fim.'],
  [2, 'Mandaste-me uma fotografia do céu a meio da tarde, só porque te lembraste de mim.', 'Hoje ri-me sozinho no trabalho por tua causa. Depois conto-te.'],
  [3, 'A tua mão à procura da minha no meio da rua, sem olhares.', 'Cantaste no carro a música toda, com a letra errada. Não te corrigi.'],
  [4, 'Ligaste só para ouvir a minha voz. Dois minutos que me valeram o dia.', 'O teu "já cheguei" à porta. Continua a ser o som de que mais gosto.'],
  [5, null, 'Vi-te a dançar na cozinha quando pensavas que eu não estava a ver.'],
  [6, 'Ouviste a minha história do trabalho até ao fim, mesmo cansado.', 'Emprestaste-me o cachecol e ficaste tu com frio. Reparei.'],
  [8, 'O passeio à beira-rio sem destino. Não precisámos de dizer quase nada.', 'Paraste para fazer festas a todos os cães do caminho. A todos.'],
  [9, 'Disseste "nós" a falar das férias do ano que vem.', 'A maneira como explicas as coisas à tua avó, com toda a paciência.'],
  [10, 'Riste-te tanto ao jantar que tiveste de sair da mesa.', 'Trouxeste-me um pastel de nata "porque sim".'],
  [11, 'Arranjaste a estante que eu andava a adiar há meses.', 'Lembraste-te do nome do meu colega novo. Eu só te tinha dito uma vez.'],
  [13, 'O abraço demorado antes de saíres de casa.', 'Ficaste comigo ao telefone até eu chegar a casa.'],
  [14, 'Domingo de chuva, manta e sopa. Não trocava por nada.', 'Leste-me em voz alta o capítulo de que mais gostaste.'],
  [15, 'Viste o jogo comigo e torceste a sério.', 'Guardaste-me lugar no sofá, com a almofada de que gosto.'],
  [16, 'A tua letra na lista das compras. Até aí fazes desenhos.', 'Pediste desculpa primeiro. Eu sei quanto isso te custa.'],
  [17, 'Fomos ver o mar só porque sim, já de noite.', 'Disseste que tinhas orgulho em mim. Fiquei a pensar nisso o dia inteiro.'],
  [19, 'Ensinaste-me a fazer o arroz da tua mãe.', 'A tua cara quando provaste o arroz. Valeu a pena queimar o primeiro.'],
  [20, 'Acordaste-me com cuidado, de luz apagada.', 'Puseste a nossa música quando entrei em casa.'],
  [21, 'Planeámos a viagem no chão da sala, com o mapa aberto.', 'Marcaste no mapa todos os sítios onde queres ir comigo.'],
  [23, 'Primeiro dia aqui. Quero lembrar-me destas coisas pequenas.', 'Vamos escrever isto todos os dias? Eu começo: gosto de chegar a casa e estares cá.'],
];

/** Há quantos dias foi o aniversário ("Três anos de nós"): a relação começou 3 anos antes desse dia. */
const DIAS_ANIVERSARIO = 58;
const ANOS_ANIVERSARIO = 3;

// [id, quem guardou, há quantos dias, título, categoria, local, texto, fotos].
const MOMENTOS: [string, string, number, string, string, string, string, string[]][] = [
  [
    'demo-1',
    DEMO_PAR,
    6,
    'Pôr do sol na Costa Nova',
    'Passeio',
    'Costa Nova, Aveiro',
    'Chegámos mesmo a tempo. Ficámos sentados no paredão até o céu ficar roxo, sem pressa nenhuma de voltar.',
    ['demo/por-do-sol.jpg', 'demo/praia.jpg'],
  ],
  [
    'demo-2',
    DEMO_EU,
    27,
    'Fim de semana na Serra da Estrela',
    'Viagem',
    'Manteigas',
    'Dois dias de frio, lareira e queijo. Subimos até à Torre e o Tiago fez o primeiro boneco de neve do ano.',
    ['demo/serra.jpg', 'demo/lago.jpg'],
  ],
  [
    'demo-3',
    DEMO_EU,
    DIAS_ANIVERSARIO,
    'Noite de estrelas no Alentejo',
    'Data especial',
    'Monsaraz',
    'Três anos de nós. Deitámo-nos na relva a contar estrelas cadentes e perdemos a conta à quarta.',
    ['demo/noite.jpg'],
  ],
  [
    'demo-4',
    DEMO_PAR,
    96,
    'Caminhada na Arrábida',
    'Passeio',
    'Serra da Arrábida',
    'Doze quilómetros, um mergulho no fim e a promessa de voltar na primavera.',
    ['demo/trilho.jpg', 'demo/praia.jpg'],
  ],
  [
    'demo-5',
    DEMO_EU,
    141,
    'Piquenique entre as papoilas',
    'Passeio',
    'Castro Verde',
    'Uma toalha, pão, queijo e o campo todo só para nós.',
    ['demo/campo.jpg'],
  ],
];

// [id, baralho, texto, há quantos dias foi publicada (só as de "hoje")]. Duas por baralho, pela ordem
// em que aparecem, mais a pergunta de hoje e a de ontem.
const PERGUNTAS: [string, Baralho, string, number?][] = [
  ['demo-p-divertidas-1', 'divertidas', 'Que música cantas sempre com a letra errada?'],
  ['demo-p-divertidas-2', 'divertidas', 'Qual foi a coisa mais disparatada que já fizemos juntos?'],
  ['demo-p-romanticas-1', 'romanticas', 'Em que momento percebeste que gostavas de mim?'],
  ['demo-p-romanticas-2', 'romanticas', 'Que gesto pequeno meu te faz sentir em casa?'],
  ['demo-p-profundas-1', 'profundas', 'O que aprendeste sobre ti desde que estamos juntos?'],
  ['demo-p-profundas-2', 'profundas', 'De que momento nosso tens medo de te esquecer?'],
  ['demo-p-futuro-1', 'futuro', 'Onde nos imaginas daqui a dez anos?'],
  ['demo-p-futuro-2', 'futuro', 'Que tradição gostavas que começássemos este ano?'],
  ['demo-p-viagens-1', 'viagens', 'Que viagem ainda nos falta fazer?'],
  ['demo-p-viagens-2', 'viagens', 'Qual foi o melhor pequeno-almoço que tomámos fora de casa?'],
  ['demo-p-proust-1', 'proust', 'Qual é a tua ideia de felicidade perfeita?'],
  ['demo-p-proust-2', 'proust', 'Que talento gostavas de ter?'],
  ['demo-p-hoje-1', 'hoje', 'O que te fez sorrir hoje?', 0],
  ['demo-p-hoje-2', 'hoje', 'Que cheiro te leva logo para a infância?', 1],
];

// [pergunta, a Rita, o Tiago, há quantos dias]. Uma revelada, uma só do Tiago (a de hoje: às cegas
// para a Rita) e uma só da Rita (à espera do Tiago).
const RESPOSTAS: [string, string | null, string | null, number][] = [
  ['demo-p-hoje-1', null, 'O teu bilhete no bolso do casaco. Ainda o tenho comigo.', 0],
  ['demo-p-viagens-1', 'Os Açores, de ilha em ilha, sem horários.', null, 2],
  [
    'demo-p-romanticas-1',
    'Quando me esperaste à chuva à porta do cinema, com um guarda-chuva só para mim.',
    'No dia em que te riste de uma piada minha que não tinha graça nenhuma.',
    4,
  ],
];

// [id, quem criou, título, categoria, nota, criado há quantos dias, data alvo daqui a quantos dias,
// cumprido há quantos dias, por quem]. Oito, dos dois; três cumpridos, um deles da Rita e cumprido
// pelo Tiago.
const OBJETIVOS: [string, string, string, CategoriaObjetivo, string | null, number, number | null, number | null, string | null][] = [
  ['demo-o-1', DEMO_EU, 'Ir a Roma', 'viagem', 'Comer gelado na Piazza Navona e perdermo-nos em Trastevere.', 2, 23, null, null],
  ['demo-o-2', DEMO_PAR, 'Ver o nascer do sol na praia', 'encontros', null, 5, null, null, null],
  ['demo-o-3', DEMO_EU, 'Pintar a sala de verde', 'casa', 'Aquele verde do café da esquina.', 9, null, null, null],
  ['demo-o-4', DEMO_PAR, 'Correr juntos os 10 km de Lisboa', 'marcos', null, 12, 120, null, null],
  ['demo-o-5', DEMO_EU, 'Aprender a fazer pão', 'outros', null, 15, null, null, null],
  ['demo-o-6', DEMO_EU, 'Jantar no sítio do primeiro encontro', 'encontros', 'A mesma mesa, se der.', 18, null, 6, DEMO_PAR],
  ['demo-o-7', DEMO_PAR, 'Fim de semana na Serra da Estrela', 'viagem', null, 21, null, 14, DEMO_PAR],
  ['demo-o-8', DEMO_EU, 'Montar a estante nova', 'casa', null, 22, null, 11, DEMO_EU],
];

// [id, quem criou, título, emoji, anual, dia]: uma viagem daqui a 23 dias, os anos do Tiago (todos
// os anos, daqui a 40 dias) e um concerto que já passou. O dia é "daqui a quantos dias" (negativo =
// já passou); nos anos do Tiago conta-se a partir do dia de anos deste ano.
const CONTAGENS: [string, string, string, string | null, boolean, number][] = [
  ['demo-c-1', DEMO_EU, 'Roma', '✈️', false, 23],
  ['demo-c-2', DEMO_EU, 'Anos do Tiago', '🎂', true, 40],
  ['demo-c-3', DEMO_PAR, 'Concerto no Coliseu', '🎶', false, -15],
];
/** Há quantos anos nasceu o Tiago (a contagem anual guarda o dia em que nasceu). */
const IDADE_DO_TIAGO = 33;

// [id, quem escreveu, título, carta, escrita há quantos dias, abre daqui a quantos dias (negativo = o
// dia já chegou), aberta há quantos dias]. Duas do Tiago para a Rita (uma pronta por abrir e uma que
// só abre daqui a 2 meses) e duas da Rita para o Tiago (uma que ele já abriu e uma que ainda dá para
// mudar).
const CAPSULAS: [string, string, string, string, number, number, number | null][] = [
  [
    'demo-k-1',
    DEMO_PAR,
    'Para abrires num dia qualquer',
    'Rita, escrevo isto na varanda, contigo a dormir lá dentro. Quando abrires, lembra-te de que hoje fui muito feliz ao teu lado. Guarda-me um abraço para quando chegar a casa.',
    20,
    -1,
    null,
  ],
  ['demo-k-2', DEMO_PAR, 'Para o Dia dos Namorados', 'Se estás a ler isto, já é fevereiro e eu ainda gosto mais de ti do que em dezembro. O jantar hoje é por minha conta.', 3, 61, null],
  [
    'demo-k-3',
    DEMO_EU,
    'Para depois da tua entrevista',
    'Tiago, corra como correr, eu já tenho orgulho em ti. Logo há bolo de chocolate à tua espera.',
    21,
    -7,
    7,
  ],
  ['demo-k-4', DEMO_EU, 'Para o nosso verão', 'Quando abrires isto já devemos ter os pés na areia. Prometo não me queixar da água fria.', 2, 200, null],
];

type LinhaResposta = { perguntaId: string; eu: string | null; euEm: string | null; par: string | null; parEm: string | null };

const copia = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const indisponivel = (): never => {
  throw new ErroApp('demo_indisponivel');
};

/** Uma demonstração nova (`hoje` só muda nos testes). */
export function criarApiDemo(hoje: () => string = hojeLocal): Api {
  const criadoEm = hoje();
  let eu: Perfil = { userId: DEMO_EU, nome: 'Rita', tratamento: 'ela', fuso: 'Europe/Lisbon', lembreteAtivo: true, lembreteHora: '21:00' };
  const par: Perfil = { userId: DEMO_PAR, nome: 'Tiago', tratamento: 'ele', fuso: 'Europe/Lisbon', lembreteAtivo: true, lembreteHora: '21:00' };
  let espaco: Espaco = {
    id: ESPACO_ID,
    codigo: 'RT7K2M',
    // Por anos de calendário: o momento "Três anos de nós" calha no dia do aniversário.
    inicioRelacao: anosAntes(haDias(criadoEm, DIAS_ANIVERSARIO), ANOS_ANIVERSARIO),
    fechado: false,
    plano: 'gratis',
    nome: 'Entre Nós',
    iconeEmoji: null,
    iconeCor: null,
    iconeFoto: null,
    criadoEm: `${haDias(criadoEm, 23)}T09:00:00.000Z`,
  };
  const diario: Linha[] = DIARIO.map(([n, e, p]) => ({ dia: haDias(criadoEm, n), eu: e, par: p }));
  let momentos: Momento[] = MOMENTOS.map(([id, autorId, n, titulo, categoria, local, texto, fotos]) => ({
    id,
    autorId,
    titulo,
    dia: haDias(criadoEm, n),
    categoria,
    local,
    texto,
    fotos,
    extra: {},
  }));
  let seguinte = 1;
  let perguntas: Pergunta[] = PERGUNTAS.map(([id, baralho, texto, haQuantos], i) => ({
    id,
    baralho,
    texto,
    posicao: i,
    publicarEm: haQuantos === undefined ? null : haDias(criadoEm, haQuantos),
    autorId: null,
    criadaEm: `${haDias(criadoEm, 23)}T09:00:00.000Z`,
  }));
  const respostas: LinhaResposta[] = RESPOSTAS.map(([perguntaId, e, p, n]) => ({
    perguntaId,
    eu: e,
    euEm: e === null ? null : `${haDias(criadoEm, n)}T21:10:00.000Z`,
    par: p,
    parEm: p === null ? null : `${haDias(criadoEm, n)}T08:40:00.000Z`,
  }));
  let objetivos: Objetivo[] = OBJETIVOS.map(([id, autorId, titulo, categoria, nota, criado, alvo, cumprido, por]) => ({
    id,
    autorId,
    titulo,
    categoria,
    nota,
    dataAlvo: alvo === null ? null : haDias(criadoEm, -alvo),
    cumpridoEm: cumprido === null ? null : `${haDias(criadoEm, cumprido)}T19:30:00.000Z`,
    cumpridoPor: por,
    criadoEm: `${haDias(criadoEm, criado)}T09:00:00.000Z`,
  }));
  let contagens: Contagem[] = CONTAGENS.map(([id, autorId, titulo, emoji, anual, daqui]) => ({
    id,
    autorId,
    titulo,
    // Por anos de calendário, como `inicioRelacao`: a próxima ocorrência calha no dia certo.
    dia: anual ? anosAntes(haDias(criadoEm, -daqui), IDADE_DO_TIAGO) : haDias(criadoEm, -daqui),
    emoji,
    anual,
  }));
  // Guardadas com a carta sempre; é `capsulaParaFora` que a esconde.
  type LinhaCapsula = Omit<Capsula, 'texto' | 'pronta' | 'editavel'> & { texto: string };
  let capsulas: LinhaCapsula[] = CAPSULAS.map(([id, autorId, titulo, texto, escrita, abre, aberta]) => ({
    id,
    autorId,
    destinatarioId: autorId === DEMO_EU ? DEMO_PAR : DEMO_EU,
    titulo,
    texto,
    abreEm: haDias(criadoEm, -abre),
    abertaEm: aberta === null ? null : `${haDias(criadoEm, aberta)}T09:20:00.000Z`,
    criadaEm: `${haDias(criadoEm, escrita)}T22:15:00.000Z`,
  }));
  // Hora das respostas dadas agora: sempre depois das iniciais e a crescer, para a ordem ser estável.
  let respondidas = 0;
  const agora = () => {
    const n = respondidas++ % 3600;
    const dois = (x: number) => String(x).padStart(2, '0');
    return `${criadoEm}T23:${dois(Math.floor(n / 60))}:${dois(n % 60)}.000Z`;
  };

  // A regra às cegas: o texto do par só sai daqui depois de eu ter escrito nesse dia.
  const paraFora = (l: Linha): DiaDiario => ({
    dia: l.dia,
    meuTexto: l.eu,
    parEscreveu: l.par !== null,
    parTexto: l.eu !== null ? l.par : null,
    parApagado: false,
  });
  // A mesma regra nas perguntas: a resposta do par (e a hora dela) só sai depois de eu responder.
  const respostaParaFora = (l: LinhaResposta, p: Pergunta): RespostaPergunta => ({
    perguntaId: p.id,
    baralho: p.baralho,
    pergunta: p.texto,
    ativa: true,
    minha: l.eu,
    minhaEm: l.euEm,
    parRespondeu: l.par !== null,
    parResposta: l.eu !== null ? l.par : null,
    parEm: l.eu !== null ? l.parEm : null,
  });
  // A regra das cápsulas, como `capsules_list` (os dois estão no mesmo fuso, por isso o dia é o mesmo):
  // a carta só sai para quem a escreveu, ou para quem a recebe a partir do dia.
  const capsulaParaFora = (c: LinhaCapsula): Capsula => {
    const chegou = c.abreEm <= hoje();
    const pronta = c.destinatarioId === DEMO_EU && chegou;
    return {
      ...c,
      texto: c.autorId === DEMO_EU || pronta ? c.texto : null,
      pronta,
      editavel: c.autorId === DEMO_EU && c.abertaEm === null && !chegou,
    };
  };
  // Os limites de `write_capsule` e `update_capsule`, pela mesma ordem; a data só quando `verData`.
  const capsulaLimpa = (c: { titulo: string; texto: string; abreEm: string }, verData: boolean) => {
    const titulo = c.titulo.trim();
    const texto = c.texto.trim();
    if (titulo.length === 0) throw new ErroApp('titulo_vazio');
    if (titulo.length > MAX_TITULO_CAPSULA) throw new ErroApp('titulo_longo');
    if (texto.length === 0) throw new ErroApp('texto_vazio');
    if (texto.length > MAX_CARTA) throw new ErroApp('texto_longo');
    // De amanhã a 10 anos.
    if (verData && (c.abreEm < haDias(hoje(), -1) || c.abreEm > anosAntes(hoje(), -ANOS_CAPSULA))) throw new ErroApp('data_fora_do_limite');
    return { titulo, texto, abreEm: c.abreEm };
  };
  const maisRecente = (l: LinhaResposta) => [l.euEm, l.parEm].filter((x): x is string => x !== null).sort().pop() ?? '';
  const ordenados = () => [...momentos].sort((a, b) => (a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : 0));

  return {
    // --- sessão: sempre aberta, como a Rita ---
    sessao: async () => ({ userId: DEMO_EU }),
    aoMudarSessao: () => () => {},
    enviarCodigoEmail: async () => {},
    confirmarCodigoEmail: async () => {},
    entrarComApple: async () => {},
    entrarComGoogle: async () => {},
    terminarSessao: async () => indisponivel(),

    // --- perfil ---
    meuPerfil: async () => ({ ...eu }),
    async guardarPerfil(nome, tratamento, fuso) {
      eu = { ...eu, nome: nome.trim(), tratamento, fuso };
      return { ...eu };
    },
    async atualizarLembrete(ativo, hora) {
      eu = { ...eu, lembreteAtivo: ativo, lembreteHora: hora };
      return { ...eu };
    },

    // --- espaço ---
    meuEspaco: async () => ({ espaco: { ...espaco }, par: { ...par }, eu: { ...eu } }),
    espacosAnteriores: async () => [],
    criarEspaco: async () => ({ ...espaco }),
    entrarEspaco: async () => ({ ...espaco }),
    async definirInicioRelacao(dia) {
      espaco = { ...espaco, inicioRelacao: dia };
    },
    async atualizarEspaco(campos) {
      espaco = { ...espaco, ...campos };
      return { ...espaco };
    },

    // --- diário ---
    async diasDiario({ antes, procura }) {
      const q = procura?.trim().toLocaleLowerCase('pt-PT');
      return diario
        .map(paraFora)
        .filter((d) => !antes || d.dia < antes)
        .filter((d) => !q || [d.meuTexto, d.parTexto].some((x) => x?.toLocaleLowerCase('pt-PT').includes(q)))
        .sort((a, b) => (a.dia < b.dia ? 1 : -1))
        .slice(0, POR_PAGINA);
    },
    async escreverDiario(dia, texto) {
      const limpo = texto.trim();
      if (limpo.length === 0) throw new ErroApp('texto_vazio');
      if (limpo.length > MAX_TEXTO) throw new ErroApp('texto_longo');
      if (!podeEscrever(dia, hoje())) throw new ErroApp('dia_fora_do_limite');
      const linha = diario.find((l) => l.dia === dia);
      if (linha) linha.eu = limpo;
      else diario.push({ dia, eu: limpo, par: null });
    },
    diasJuntos: async () => diario.filter((l) => l.eu !== null && l.par !== null).length,

    // --- momentos ---
    momentos: async () => copia(ordenados()),
    async guardarMomento({ id, ...campos }) {
      if (id) {
        const atual = momentos.find((m) => m.id === id);
        // Como a api a sério hoje: editar um momento do par (ou que já não existe) dá o erro geral.
        if (!atual || atual.autorId !== DEMO_EU) throw new ErroApp('desconhecido');
        const novo = { ...atual, ...campos };
        momentos = momentos.map((m) => (m.id === id ? novo : m));
        return copia(novo);
      }
      const novo: Momento = { ...campos, id: `demo-novo-${seguinte++}`, autorId: DEMO_EU };
      // À frente dos do mesmo dia, como o mais recente no servidor.
      momentos = [novo, ...momentos];
      return copia(novo);
    },
    async apagarMomento(id) {
      const atual = momentos.find((m) => m.id === id);
      if (!atual || atual.autorId !== DEMO_EU) throw new ErroApp('nao_autorizado');
      momentos = momentos.filter((m) => m.id !== id);
    },
    // Nada é enviado: a foto escolhida fica onde está e o "caminho" é o próprio endereço local.
    enviarFoto: async (uriLocal) => uriLocal,
    enviarIconeEspaco: async (uriLocal) => uriLocal,
    apagarFotos: async () => {},
    async urlsFotos(caminhos) {
      const res: Record<string, string> = {};
      for (const c of caminhos) res[c] = c in FOTOS ? uriDe(FOTOS[c]) : c;
      return res;
    },

    // --- perguntas às cegas ---
    // Pela ordem do servidor: baralho (o nome guardado), posição e data de criação.
    perguntas: async () =>
      copia(
        [...perguntas].sort(
          (a, b) =>
            baralhoParaBd(a.baralho).localeCompare(baralhoParaBd(b.baralho)) ||
            a.posicao - b.posicao ||
            a.criadaEm.localeCompare(b.criadaEm),
        ),
      ),
    async respostasPerguntas() {
      return [...respostas]
        .sort((a, b) => maisRecente(b).localeCompare(maisRecente(a)))
        .flatMap((l) => {
          const p = perguntas.find((x) => x.id === l.perguntaId);
          return p ? [respostaParaFora(l, p)] : [];
        });
    },
    async responderPergunta(perguntaId, texto) {
      const limpo = texto.trim();
      if (limpo.length === 0) throw new ErroApp('texto_vazio');
      if (limpo.length > MAX_RESPOSTA) throw new ErroApp('texto_longo');
      if (!perguntas.some((p) => p.id === perguntaId)) throw new ErroApp('pergunta_inexistente');
      const linha = respostas.find((l) => l.perguntaId === perguntaId);
      if (linha) {
        linha.eu = limpo;
        linha.euEm = agora();
      } else {
        respostas.push({ perguntaId, eu: limpo, euEm: agora(), par: null, parEm: null });
      }
    },
    async criarPergunta(texto) {
      const limpo = texto.trim();
      if (limpo.length === 0) throw new ErroApp('texto_vazio');
      if (limpo.length > MAX_PERGUNTA_NOSSA) throw new ErroApp('texto_longo');
      const nova: Pergunta = {
        id: `demo-p-nossa-${seguinte++}`,
        baralho: 'nossas',
        texto: limpo,
        posicao: 0,
        publicarEm: null,
        autorId: DEMO_EU,
        criadaEm: agora(),
      };
      perguntas = [...perguntas, nova];
      return copia(nova);
    },
    async apagarPergunta(id) {
      // Como no servidor: só uma pergunta nossa, criada por mim e ainda sem respostas.
      const p = perguntas.find((x) => x.id === id);
      const comRespostas = respostas.some((l) => l.perguntaId === id);
      if (!p || p.baralho !== 'nossas' || p.autorId !== DEMO_EU || comRespostas) throw new ErroApp('pergunta_com_respostas');
      perguntas = perguntas.filter((x) => x.id !== id);
    },
    resumoNos: async () => ({
      perguntasPorResponder: respostas.filter((l) => l.par !== null && l.eu === null).length,
      objetivosCumpridos: objetivos.filter((o) => o.cumpridoEm !== null).length,
      objetivosTotal: objetivos.length,
      capsulasParaAbrir: capsulas.filter((c) => c.destinatarioId === DEMO_EU && c.abertaEm === null && c.abreEm <= hoje()).length,
    }),

    // --- objetivos e contagens ---
    // Pela ordem do servidor: do mais recente para o mais antigo.
    objetivos: async () => copia([...objetivos].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))),
    async guardarObjetivo({ id, ...campos }) {
      const limpo = limparObjetivo(campos);
      if (id) {
        const atual = objetivos.find((o) => o.id === id);
        // Como a api a sério: um objetivo que já não existe dá o erro geral. Qualquer um dos dois edita.
        if (!atual) throw new ErroApp('desconhecido');
        const novo = { ...atual, ...limpo };
        objetivos = objetivos.map((o) => (o.id === id ? novo : o));
        return copia(novo);
      }
      const novo: Objetivo = { ...limpo, id: `demo-o-novo-${seguinte++}`, autorId: DEMO_EU, cumpridoEm: null, cumpridoPor: null, criadoEm: agora() };
      objetivos = [...objetivos, novo];
      return copia(novo);
    },
    async marcarObjetivo(id, cumprido) {
      const atual = objetivos.find((o) => o.id === id);
      if (!atual) throw new ErroApp('desconhecido');
      // Como o trigger no servidor: quem cumpre fica guardado na passagem; desmarcar limpa.
      const jaEstava = atual.cumpridoEm !== null;
      const novo: Objetivo = {
        ...atual,
        cumpridoEm: cumprido ? agora() : null,
        cumpridoPor: cumprido ? (jaEstava ? atual.cumpridoPor : DEMO_EU) : null,
      };
      objetivos = objetivos.map((o) => (o.id === id ? novo : o));
      return copia(novo);
    },
    async apagarObjetivo(id) {
      const atual = objetivos.find((o) => o.id === id);
      if (!atual || atual.autorId !== DEMO_EU) throw new ErroApp('nao_autorizado');
      objetivos = objetivos.filter((o) => o.id !== id);
    },
    // Pela ordem do servidor: a data guardada.
    contagens: async () => copia([...contagens].sort((a, b) => a.dia.localeCompare(b.dia))),
    async guardarContagem({ id, ...campos }) {
      const limpa = limparContagem(campos);
      if (id) {
        const atual = contagens.find((c) => c.id === id);
        if (!atual) throw new ErroApp('desconhecido');
        const nova = { ...atual, ...limpa };
        contagens = contagens.map((c) => (c.id === id ? nova : c));
        return copia(nova);
      }
      const nova: Contagem = { ...limpa, id: `demo-c-nova-${seguinte++}`, autorId: DEMO_EU };
      contagens = [...contagens, nova];
      return copia(nova);
    },
    async apagarContagem(id) {
      const atual = contagens.find((c) => c.id === id);
      if (!atual || atual.autorId !== DEMO_EU) throw new ErroApp('nao_autorizado');
      contagens = contagens.filter((c) => c.id !== id);
    },

    // --- cápsulas do tempo ---
    // Pela ordem do servidor: a data de abrir e depois a de criação.
    capsulas: async () =>
      [...capsulas].sort((a, b) => a.abreEm.localeCompare(b.abreEm) || a.criadaEm.localeCompare(b.criadaEm)).map(capsulaParaFora),
    async escreverCapsula(c) {
      const limpa = capsulaLimpa(c, true);
      const nova: LinhaCapsula = { ...limpa, id: `demo-k-nova-${seguinte++}`, autorId: DEMO_EU, destinatarioId: DEMO_PAR, abertaEm: null, criadaEm: agora() };
      capsulas = [...capsulas, nova];
      return nova.id;
    },
    async editarCapsula(id, c) {
      // Como no servidor: só o que escrevi (senão é como se não existisse) e só enquanto ninguém a
      // abriu e não chegou o dia; a data só se verifica quando muda.
      const atual = capsulas.find((x) => x.id === id);
      if (!atual || atual.autorId !== DEMO_EU) throw new ErroApp('nao_encontrado');
      if (atual.abertaEm !== null || atual.abreEm <= hoje()) throw new ErroApp('capsula_bloqueada');
      const limpa = capsulaLimpa(c, c.abreEm !== atual.abreEm);
      capsulas = capsulas.map((x) => (x.id === id ? { ...atual, ...limpa } : x));
    },
    async apagarCapsula(id) {
      // Só o que escrevi e enquanto ninguém a abriu, mesmo que já esteja pronta para o par.
      const atual = capsulas.find((x) => x.id === id);
      if (!atual || atual.autorId !== DEMO_EU) throw new ErroApp('nao_encontrado');
      if (atual.abertaEm !== null) throw new ErroApp('capsula_bloqueada');
      capsulas = capsulas.filter((x) => x.id !== id);
    },
    async abrirCapsula(id) {
      // Só quem a recebe e só a partir do dia; a primeira vez marca a hora, as seguintes só leem.
      const atual = capsulas.find((x) => x.id === id);
      if (!atual || atual.destinatarioId !== DEMO_EU) throw new ErroApp('nao_encontrado');
      if (atual.abreEm > hoje()) throw new ErroApp('capsula_por_abrir');
      const aberta = atual.abertaEm === null ? { ...atual, abertaEm: agora() } : atual;
      capsulas = capsulas.map((x) => (x.id === id ? aberta : x));
      return capsulaParaFora(aberta);
    },

    // --- conta ---
    registarDispositivo: async () => {},
    // A mesma forma (chaves em inglês) que `export_my_data` devolve na base de dados.
    exportarMeusDados: async () => ({
      profile: { name: eu.nome, pronoun: tratamentoParaBd(eu.tratamento) },
      diary: diario.filter((l) => l.eu !== null).map((l) => ({ space_id: espaco.id, day: l.dia, body: l.eu })),
      moments: copia(momentos.filter((m) => m.autorId === DEMO_EU)).map((m) => ({
        id: m.id, space_id: espaco.id, title: m.titulo, day: m.dia, category: m.categoria,
        location: m.local, body: m.texto, photos: m.fotos, extra: m.extra,
      })),
      question_answers: respostas.flatMap((l) => {
        const p = perguntas.find((x) => x.id === l.perguntaId);
        if (!p || l.eu === null) return [];
        return [{ question_id: p.id, deck: baralhoParaBd(p.baralho), question: p.texto, body: l.eu, created_at: l.euEm, updated_at: l.euEm }];
      }),
      custom_questions: perguntas
        .filter((p) => p.baralho === 'nossas' && p.autorId === DEMO_EU)
        .map((p) => ({ id: p.id, space_id: espaco.id, body: p.texto, created_at: p.criadaEm })),
      goals: copia(objetivos.filter((o) => o.autorId === DEMO_EU)).map((o) => ({
        id: o.id, space_id: espaco.id, title: o.titulo, category: categoriaParaBd(o.categoria), note: o.nota,
        target_date: o.dataAlvo, done_at: o.cumpridoEm, created_at: o.criadoEm,
      })),
      countdowns: copia(contagens.filter((c) => c.autorId === DEMO_EU)).map((c) => ({
        id: c.id, space_id: espaco.id, title: c.titulo, day: c.dia, emoji: c.emoji, yearly: c.anual,
      })),
      // Só as cápsulas que escrevi; as que o par me escreveu são dele.
      time_capsules: capsulas
        .filter((c) => c.autorId === DEMO_EU)
        .map((c) => ({ id: c.id, space_id: espaco.id, title: c.titulo, body: c.texto, open_on: c.abreEm, opened_at: c.abertaEm, created_at: c.criadaEm })),
    }),
    sairDoEspaco: async () => indisponivel(),
    apagarConta: async () => indisponivel(),
    apagarPedeApple: async () => false,
  };
}

export const apiDemo: Api = criarApiDemo();
