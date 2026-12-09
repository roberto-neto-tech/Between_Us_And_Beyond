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
  /** Caminho no bucket `fotos`. */
  iconeFoto: string | null;
  /** ISO 8601 (criado_em); serve para ordenar os espaços anteriores. */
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
  /** Caminhos no bucket `fotos` (máx. 10). */
  fotos: string[];
  extra: Record<string, unknown>;
};

export type NovoMomento = Omit<Momento, 'id' | 'autorId'>;

export type Sessao = { userId: string };

export type Plataforma = 'ios' | 'android' | 'web';
