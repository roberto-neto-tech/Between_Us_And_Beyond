// Medidas e tipografia iguais em todos os temas (docs/visual/direcoes.html). Grelha de 8.
import type { TextStyle } from 'react-native';

export const esp = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const raio = {
  chip: 999,
  cartao: 16,
  botao: 14,
  fab: 18,
  icone: 10,
  iconeGrande: 22,
  /** Miniatura de um tema (fundo e cartão em pequeno). */
  mini: 12,
  miniCartao: 10,
  miniBotao: 8,
  /** Cantos de cima da folha que sobe de baixo. */
  folha: 24,
  telefone: 40,
  /** Raio mais pequeno que um canto concêntrico pode ter (abaixo disto parece um erro). */
  minimo: 4,
} as const;

/**
 * Concentricidade dos cantos (regra da Apple, também boa no Android): um elemento encostado à
 * borda de um contentor, a `folga` pt dela, tem raio = raio do contentor − folga. Assim as duas
 * curvas ficam paralelas. Usar sempre com `borderCurve: 'continuous'` (curva contínua no iOS).
 */
export function concentrico(exterior: number, folga: number, minimo: number = raio.minimo): number {
  return Math.max(exterior - folga, minimo);
}

export const alt = {
  botao: 48,
  linha: 48,
  chip: 24,
  /**
   * Barra de separadores nas maquetas: 72 = 1 da linha de cima + 55 dos separadores + 16 em baixo.
   * No aparelho, a margem de baixo é a área segura (quando é maior do que 16).
   */
  barraTabs: 72,
  fab: 56,
  avatar: 24,
  avatarM: 32,
  avatarG: 72,
  cabecalho: 40,
  botaoIcone: 40,
  iconeEspaco: 32,
  /** Ícone grande da marca/espaço (entrar, primeira vez, Nós). */
  iconeMarca: 72,
  /** Campo do código de 6 caracteres e cada caixa do código mostrado. */
  campoCodigo: 56,
  caixaCodigo: 44,
  /** Ícone no topo de uma folha (pedido de avisos, confirmações). */
  iconeFolha: 48,
  /** Pega da folha. */
  pegaLargura: 36,
  pegaAltura: 4,
  /** Alvo de toque mínimo (pt). */
  toque: 44,
  /** Campo de escrever à mão (diário): altura mínima, cinco linhas de Caveat + recheio. */
  campoMao: 144,
  /** Espessura das linhas fictícias por baixo do desfoque (diário às cegas). */
  linhaFicticia: 10,
  /** Círculo do botão de tirar uma foto (canto da miniatura); o alvo de toque tem 44. */
  remover: 28,
  /** Pontos da galeria (página atual e as outras). */
  ponto: 6,
  /** Interruptor (lembrete): pista e bola. A linha onde vive tem 48. */
  pistaLargura: 48,
  pistaAltura: 28,
  bola: 22,
  /** Amostra de cor (paletas): o círculo é o próprio alvo de toque. */
  amostra: 44,
  /** Ícone do espaço na pré-visualização de "Nome e ícone" e em Nós (igual à marca). */
  iconeEspacoGrande: 72,
  /** Miniatura de um tema: cartão do diário em pequeno e o botão. */
  miniBotao: 28,
  miniAvatar: 16,
  miniLinha: 6,
} as const;

/** Proporções (largura ÷ altura) das fotos: capa do cartão, galeria do momento e miniatura do editor. */
export const proporcao = { capa: 2, galeria: 4 / 3, miniatura: 1 } as const;

/** Fotos por linha na grelha do editor. */
export const grelha = { colunas: 3 } as const;

/** Larguras máximas: texto corrido ao centro fica com linhas equilibradas nos ecrãs largos. */
export const largura = { texto: 320 } as const;

/** Tamanhos dos ícones desenhados. */
export const icone = { g: 36, m: 22, p: 18, xp: 14 } as const;

export const fontes = {
  r: 'PlusJakartaSans_400Regular',
  m: 'PlusJakartaSans_500Medium',
  sb: 'PlusJakartaSans_600SemiBold',
  b: 'PlusJakartaSans_700Bold',
  xb: 'PlusJakartaSans_800ExtraBold',
  mao: 'Caveat_500Medium',
  maoForte: 'Caveat_600SemiBold',
} as const;

export type Fontes = typeof fontes;

type Tipo = Pick<TextStyle, 'fontFamily' | 'fontSize' | 'fontWeight' | 'letterSpacing' | 'lineHeight' | 'textTransform'>;

export const tipo = {
  titulo: { fontFamily: fontes.xb, fontSize: 28, fontWeight: '800', letterSpacing: -0.6, lineHeight: 31 },
  tituloM: { fontFamily: fontes.xb, fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  secao: { fontFamily: fontes.b, fontSize: 16, fontWeight: '700', letterSpacing: -0.2 },
  corpo: { fontFamily: fontes.m, fontSize: 15, fontWeight: '500' },
  /** Texto corrido de várias linhas (explicações nos ecrãs de entrada). */
  paragrafo: { fontFamily: fontes.m, fontSize: 15, fontWeight: '500', lineHeight: 22 },
  corpoP: { fontFamily: fontes.sb, fontSize: 14, fontWeight: '600' },
  /** Erros e ajudas por baixo dos campos. */
  ajuda: { fontFamily: fontes.m, fontSize: 13, fontWeight: '500', lineHeight: 18 },
  meta: { fontFamily: fontes.m, fontSize: 12, fontWeight: '500' },
  rotulo: {
    fontFamily: fontes.b,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  tab: { fontFamily: fontes.b, fontSize: 10, fontWeight: '700', lineHeight: 13 },
  botao: { fontFamily: fontes.b, fontSize: 15, fontWeight: '700' },
  chip: { fontFamily: fontes.b, fontSize: 11, fontWeight: '700' },
  subtitulo: { fontFamily: fontes.m, fontSize: 13, fontWeight: '500' },
  cabecalho: { fontFamily: fontes.b, fontSize: 13, fontWeight: '700' },
  codigo: { fontFamily: fontes.xb, fontSize: 28, fontWeight: '800' },
  numeroGrande: { fontFamily: fontes.xb, fontSize: 40, fontWeight: '800', letterSpacing: -1 },
  mao: { fontFamily: fontes.mao, fontSize: 21, lineHeight: 25 },
  /** Letra manuscrita dos dias anteriores (mais pequena do que a de hoje). */
  maoP: { fontFamily: fontes.mao, fontSize: 19, lineHeight: 23 },
  /** Textos da miniatura de um tema (pré-visualização). */
  mini: { fontFamily: fontes.b, fontSize: 11, fontWeight: '700' },
  maoMini: { fontFamily: fontes.mao, fontSize: 16, lineHeight: 18 },
  /** Nota de uma ou duas linhas ao lado de um ícone pequeno (ex.: "Já escreveu…"): altura de linha fixa para alinhar o ícone. */
  nota: { fontFamily: fontes.sb, fontSize: 14, fontWeight: '600', lineHeight: 20 },
} satisfies Record<string, Tipo>;

/** Intensidade do desfoque (expo-blur, 1–100) sobre o texto ainda por revelar. */
export const desfoque = { intensidade: 24 } as const;

export const design = { concentrico, esp, raio, alt, largura, icone, tipo, fontes, desfoque, proporcao, grelha };
