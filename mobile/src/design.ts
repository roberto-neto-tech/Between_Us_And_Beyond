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
  telefone: 40,
} as const;

export const alt = { botao: 48, linha: 48, chip: 24, barraTabs: 72, fab: 56, avatar: 24 } as const;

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
  corpoP: { fontFamily: fontes.sb, fontSize: 14, fontWeight: '600' },
  meta: { fontFamily: fontes.m, fontSize: 12, fontWeight: '500' },
  rotulo: {
    fontFamily: fontes.b,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  tab: { fontFamily: fontes.b, fontSize: 10, fontWeight: '700' },
  numeroGrande: { fontFamily: fontes.xb, fontSize: 40, fontWeight: '800', letterSpacing: -1 },
  mao: { fontFamily: fontes.mao, fontSize: 21, lineHeight: 25 },
} satisfies Record<string, Tipo>;

export const design = { esp, raio, alt, tipo, fontes };
