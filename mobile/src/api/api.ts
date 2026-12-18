import type { Capsula, Contagem, DiaDiario, Espaco, Momento, NovaCapsula, NovaContagem, NovoMomento, NovoObjetivo, Objetivo, Perfil, Pergunta, Plataforma, RespostaPergunta, ResumoNos, Sessao, Tratamento } from './tipos';

export interface Api {
  sessao(): Promise<Sessao | null>;
  /** Devolve a função para deixar de ouvir. */
  aoMudarSessao(cb: (sessao: Sessao | null) => void): () => void;
  enviarCodigoEmail(email: string): Promise<void>;
  confirmarCodigoEmail(email: string, codigo: string): Promise<void>;
  entrarComApple(): Promise<void>;
  entrarComGoogle(): Promise<void>;
  terminarSessao(): Promise<void>;

  meuPerfil(): Promise<Perfil | null>;
  guardarPerfil(nome: string, tratamento: Tratamento, fuso: string): Promise<Perfil>;
  atualizarLembrete(ativo: boolean, hora: string): Promise<Perfil>;

  meuEspaco(): Promise<{ espaco: Espaco; par: Perfil | null; eu: Perfil } | null>;
  espacosAnteriores(): Promise<Espaco[]>;
  criarEspaco(): Promise<Espaco>;
  entrarEspaco(codigo: string): Promise<Espaco>;
  definirInicioRelacao(dia: string | null): Promise<void>;
  atualizarEspaco(campos: Partial<Pick<Espaco, 'nome' | 'iconeEmoji' | 'iconeCor' | 'iconeFoto'>>): Promise<Espaco>;

  diasDiario(opc: { espacoId?: string; antes?: string; procura?: string }): Promise<DiaDiario[]>;
  escreverDiario(dia: string, texto: string): Promise<void>;
  diasJuntos(espacoId?: string): Promise<number>;

  momentos(espacoId?: string): Promise<Momento[]>;
  guardarMomento(m: NovoMomento & { id?: string }): Promise<Momento>;
  apagarMomento(id: string): Promise<void>;
  /**
   * Prepara (1600 px, JPEG 0,8, com `prepararFoto`), envia e devolve o caminho no bucket.
   * `largura` (px) da foto original, quando já se sabe (ex.: do ImagePicker), poupa uma leitura.
   */
  enviarFoto(uriLocal: string, largura?: number): Promise<string>;
  /**
   * Foto do ícone do espaço: prepara (512 px, JPEG 0,8), envia para `{espaco}/{eu}/icone-{uuid}.jpg`
   * e devolve o caminho (a gravar com `atualizarEspaco({ iconeFoto })`).
   */
  enviarIconeEspaco(uriLocal: string, largura?: number): Promise<string>;
  apagarFotos(caminhos: string[]): Promise<void>;
  /** URLs assinados (1 h), em cache em memória até 50 min. */
  urlsFotos(caminhos: string[]): Promise<Record<string, string>>;

  /** As perguntas a que posso responder: o catálogo já publicado e as nossas. */
  perguntas(): Promise<Pergunta[]>;
  /**
   * As perguntas com alguma resposta no espaço (o meu, ou um anterior, só para ler), da mais recente
   * para a mais antiga. A resposta do par só vem depois de eu ter respondido.
   */
  respostasPerguntas(espacoId?: string): Promise<RespostaPergunta[]>;
  /** Responde (ou corrige a minha resposta). */
  responderPergunta(perguntaId: string, texto: string): Promise<void>;
  /** Cria uma pergunta nossa (1–200 caracteres). */
  criarPergunta(texto: string): Promise<Pergunta>;
  /** Só quem a criou, e só enquanto ninguém respondeu; senão `pergunta_com_respostas`. */
  apagarPergunta(id: string): Promise<void>;
  resumoNos(): Promise<ResumoNos>;

  /** Os objetivos do espaço (o meu, ou um anterior, só para ler), do mais recente para o mais antigo. */
  objetivos(espacoId?: string): Promise<Objetivo[]>;
  /** Cria (sem `id`) ou edita; qualquer um dos dois edita. O título e a nota vão aparados. */
  guardarObjetivo(o: NovoObjetivo & { id?: string }): Promise<Objetivo>;
  /** Marca como cumprido (agora) ou volta a pôr por cumprir; quem cumpriu é o servidor que escreve. */
  marcarObjetivo(id: string, cumprido: boolean): Promise<Objetivo>;
  /** Só quem o criou; senão `nao_autorizado`. */
  apagarObjetivo(id: string): Promise<void>;
  /** As contagens do espaço (o meu, ou um anterior, só para ler), pela data guardada. */
  contagens(espacoId?: string): Promise<Contagem[]>;
  /** Cria (sem `id`) ou edita; qualquer um dos dois edita. O título e o emoji vão aparados. */
  guardarContagem(c: NovaContagem & { id?: string }): Promise<Contagem>;
  /** Só quem a criou; senão `nao_autorizado`. */
  apagarContagem(id: string): Promise<void>;

  /**
   * As cápsulas que escrevi ou que são para mim (no meu espaço, ou num anterior, só para ler), pela
   * data de abrir. A carta só vem se a escrevi, ou se é para mim e o dia já chegou.
   */
  capsulas(espacoId?: string): Promise<Capsula[]>;
  /** Escreve uma cápsula para o par (abre de amanhã a 10 anos) e devolve o id; sem par, `sem_par`. */
  escreverCapsula(c: NovaCapsula): Promise<string>;
  /** Só quem a escreveu e enquanto não está pronta a abrir; senão `capsula_bloqueada`. */
  editarCapsula(id: string, c: NovaCapsula): Promise<void>;
  /** Só quem a escreveu e enquanto ninguém a abriu; senão `capsula_bloqueada`. */
  apagarCapsula(id: string): Promise<void>;
  /** Só quem a recebe e a partir do dia; antes, `capsula_por_abrir`. A primeira vez marca a hora. */
  abrirCapsula(id: string): Promise<Capsula>;

  registarDispositivo(token: string, plataforma: Plataforma): Promise<void>;
  exportarMeusDados(): Promise<unknown>;
  sairDoEspaco(): Promise<void>;
  apagarConta(): Promise<void>;
  /** Se apagar a conta vai abrir a folha da Apple (conta Apple, no iPhone), para o ecrã avisar antes. */
  apagarPedeApple(): Promise<boolean>;
}
