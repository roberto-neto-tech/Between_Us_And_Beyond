// Tipos partilhados pelo editor, pelo estado e pelas rotas dos momentos.

/** Uma foto no editor: já guardada (caminho no bucket) ou nova (escolhida neste aparelho). */
export type FotoEditor =
  | { chave: string; tipo: 'guardada'; caminho: string }
  | { chave: string; tipo: 'nova'; uri: string; /** Largura original (px), do ImagePicker. */ largura?: number };

/** O que se escreve no editor (a data como no campo, DD/MM/AAAA). */
export type FormMomento = {
  titulo: string;
  data: string;
  categoria: string;
  local: string;
  texto: string;
  fotos: FotoEditor[];
};

/** Campos já validados, prontos a gravar. */
export type DadosMomento = {
  titulo: string;
  /** AAAA-MM-DD */
  dia: string;
  categoria: string | null;
  local: string | null;
  texto: string | null;
};

export type ErrosMomento = { titulo?: string; data?: string };

/** Progresso do envio das fotos (i-ésima de n). */
export type AoProgresso = (i: number, n: number) => void;
