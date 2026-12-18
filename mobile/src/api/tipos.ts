export type Tratamento = 'ele' | 'ela' | 'neutro';

export type Perfil = {
  userId: string;
  nome: string;
  tratamento: Tratamento;
  fuso: string;
  lembreteAtivo: boolean;
  /** HH:MM */
  lembreteHora: string;
};

export type Espaco = {
  id: string;
  codigo: string;
  /** AAAA-MM-DD */
  inicioRelacao: string | null;
  fechado: boolean;
  plano: 'gratis' | 'pago';
  nome: string | null;
  iconeEmoji: string | null;
  iconeCor: string | null;
  /** Caminho no bucket `photos`. */
  iconeFoto: string | null;
  /** ISO 8601 (`created_at`); serve para ordenar os espaços anteriores. */
  criadoEm?: string;
};

export type Membro = {
  userId: string;
  estado: 'ativo' | 'arquivado' | 'saiu';
};

export type DiaDiario = {
  /** AAAA-MM-DD */
  dia: string;
  meuTexto: string | null;
  parEscreveu: boolean;
  /** Só vem preenchido depois de eu ter escrito nesse dia. */
  parTexto: string | null;
  parApagado: boolean;
};

export type Momento = {
  id: string;
  autorId: string;
  titulo: string;
  /** AAAA-MM-DD */
  dia: string;
  categoria: string | null;
  local: string | null;
  texto: string | null;
  /** Caminhos no bucket `photos` (máx. 10). */
  fotos: string[];
  extra: Record<string, unknown>;
};

export type NovoMomento = Omit<Momento, 'id' | 'autorId'>;

export type Sessao = { userId: string };

export type Plataforma = 'ios' | 'android' | 'web';

export type Baralho = 'divertidas' | 'romanticas' | 'profundas' | 'futuro' | 'viagens' | 'proust' | 'hoje' | 'nossas';

export type Pergunta = {
  id: string;
  baralho: Baralho;
  texto: string;
  posicao: number;
  /** AAAA-MM-DD; só nas perguntas de "hoje". O servidor já mostra a de amanhã (UTC): a app filtra pela data local. */
  publicarEm: string | null;
  /** Só nas perguntas nossas; nulo se quem a criou já saiu. */
  autorId: string | null;
  /** ISO 8601 */
  criadaEm: string;
};

/** Uma pergunta com alguma resposta no espaço. */
export type RespostaPergunta = {
  perguntaId: string;
  baralho: Baralho;
  pergunta: string;
  /** Falso se a pergunta foi retirada entretanto: lê-se, mas já não se responde. */
  ativa: boolean;
  minha: string | null;
  /** ISO 8601 */
  minhaEm: string | null;
  parRespondeu: boolean;
  /** Só vêm preenchidos (resposta e hora) depois de eu ter respondido. */
  parResposta: string | null;
  parEm: string | null;
};

/** Só números, para o bloco "Para os dois" em Nós. */
export type ResumoNos = {
  perguntasPorResponder: number;
  objetivosCumpridos: number;
  objetivosTotal: number;
  capsulasParaAbrir: number;
};

export type CategoriaObjetivo = 'viagem' | 'marcos' | 'encontros' | 'casa' | 'outros';

export type Objetivo = {
  id: string;
  autorId: string;
  titulo: string;
  categoria: CategoriaObjetivo;
  nota: string | null;
  /** AAAA-MM-DD */
  dataAlvo: string | null;
  /** ISO 8601; nulo enquanto está por cumprir. */
  cumpridoEm: string | null;
  /** Quem o marcou como cumprido (escrito pelo servidor); nulo se essa pessoa já saiu. */
  cumpridoPor: string | null;
  /** ISO 8601 */
  criadoEm: string;
};

export type NovoObjetivo = Pick<Objetivo, 'titulo' | 'categoria' | 'nota' | 'dataAlvo'>;

export type Contagem = {
  id: string;
  autorId: string;
  titulo: string;
  /** AAAA-MM-DD; numa contagem anual, a primeira data (ex.: o dia em que nasceu). */
  dia: string;
  emoji: string | null;
  /** Repete-se todos os anos. */
  anual: boolean;
};

export type NovaContagem = Omit<Contagem, 'id' | 'autorId'>;

/** Uma carta para o par que só abre numa data. */
export type Capsula = {
  id: string;
  autorId: string;
  /** Nulo se quem a recebia apagou a conta: a carta fica com quem a escreveu. */
  destinatarioId: string | null;
  titulo: string;
  /** Nulo para quem a recebe enquanto não chega o dia; quem a escreveu lê sempre. */
  texto: string | null;
  /** AAAA-MM-DD */
  abreEm: string;
  /** ISO 8601; nulo enquanto ninguém a abriu. */
  abertaEm: string | null;
  /** ISO 8601 */
  criadaEm: string;
  /** É para mim e o dia já chegou (aberta ou por abrir). */
  pronta: boolean;
  /** Escrevi-a, ninguém a abriu e ainda não é o dia para quem a recebe. */
  editavel: boolean;
};

export type NovaCapsula = { titulo: string; texto: string; abreEm: string };
