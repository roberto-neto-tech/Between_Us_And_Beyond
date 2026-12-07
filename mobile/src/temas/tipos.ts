export type Cores = {
  fundo: string;
  cartao: string;
  texto: string;
  suave: string;
  linha: string;
  linhaForte: string;
  destaque: string;
  /** Destaque usado como cor de texto/ícone sobre o cartão (cumpre contraste AA). */
  destaqueTexto: string;
  sobreDestaque: string;
  destaqueSuave: string;
  destaqueSombra: string;
  eu: string;
  par: string;
  perigo: string;
  barraTabs: string;
  foto: [string, string, string];
  /** Só no tema Lilás: fundo dos botões e do FAB. */
  destaqueGradiente?: [string, string];
};

export type TemaDef = { id: string; nome: string; claro: Cores; escuro: Cores };

export type Base = 'quente' | 'neutra' | 'fria';

export type TemaPers = {
  id: string;
  nome: string;
  base: Base;
  destaque: string;
  eu: string;
  par: string;
};
