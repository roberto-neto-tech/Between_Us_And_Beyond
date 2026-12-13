import type { DiaDiario, Espaco, Momento, NovoMomento, Perfil, Plataforma, Sessao, Tratamento } from './tipos';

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

  registarDispositivo(token: string, plataforma: Plataforma): Promise<void>;
  exportarMeusDados(): Promise<unknown>;
  sairDoEspaco(): Promise<void>;
  apagarConta(): Promise<void>;
  /** Se apagar a conta vai abrir a folha da Apple (conta Apple, no iPhone), para o ecrã avisar antes. */
  apagarPedeApple(): Promise<boolean>;
}
