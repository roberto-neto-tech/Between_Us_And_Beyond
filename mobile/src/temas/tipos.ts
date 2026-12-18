/** Letra sobre o destaque (botões): sempre escura, sempre clara, ou a que passar 4,5 (auto). */
export type LetraAcao = 'escura' | 'clara' | 'auto';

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
  /** Cor de Roberto/da pessoa "eu". Só marcador (avatares, pontos, bordas): nunca como texto. */
  eu: string;
  /** Cor do par. Só marcador (avatares, pontos, bordas): nunca como texto. */
  par: string;
  /** `eu` ajustado para ler como texto sobre o cartão (contraste >= 4,5). */
  euTexto: string;
  /** `par` ajustado para ler como texto sobre o cartão (contraste >= 4,5). */
  parTexto: string;
  perigo: string;
  barraTabs: string;
  foto: [string, string, string];
  /** Preferência do tema para a letra sobre o destaque (vem do TemaDef). */
  letraAcao: LetraAcao;
  /** Tinta escura do tema: o `texto` do esquema claro (igual nos dois modos). */
  tintaEscura: string;
  /** Só no tema Lilás: fundo dos botões e do FAB. */
  destaqueGradiente?: [string, string];
};

export type TemaDef<C = Cores> = { id: string; nome: string; letraAcao: LetraAcao; claro: C; escuro: C };

export type Base = 'quente' | 'neutra' | 'fria';

export type TemaPers = {
  id: string;
  nome: string;
  base: Base;
  destaque: string;
  eu: string;
  par: string;
};
