import { ajustarParaContraste } from './contraste';
import type { Cores, TemaDef } from './tipos';

type Bruto = Omit<Cores, 'euTexto' | 'parTexto' | 'letraAcao' | 'tintaEscura'>;

const PERIGO = { claro: '#C0392B', escuro: '#E5604F' };
// No Linho o destaque já é coral: "Apagar" fica carmim (25° de distância), para nunca se confundir
// com "Guardar" (pedido do Roberto, 5.12).
const PERIGO_LINHO = { claro: '#B3204A', escuro: '#F06A8F' };

const linhoClaro = {
  fundo: '#FBF8F4',
  cartao: '#FFFFFF',
  texto: '#1D1B19',
  suave: '#79716A', // #7A726B do HTML, 1 tom abaixo para 4,5 sobre o fundo
  linha: '#EFE8E0',
  linhaForte: '#D9CFC4',
  destaque: '#E8634F',
  destaqueTexto: '#BB422C', // #C9472F do HTML ajustado para 4,5 sobre o destaque suave
  sobreDestaque: '#FFFFFF',
  destaqueSuave: '#FDE7E2',
  destaqueSombra: 'rgba(232,99,79,0.35)',
  eu: '#5B6CF0',
  par: '#E8634F',
  perigo: PERIGO_LINHO.claro,
  barraTabs: '#FFFFFFEE',
  foto: ['#F7C9A9', '#E8634F', '#B23A5C'],
} satisfies Bruto;

const lilasClaro = {
  fundo: '#F7F6FB',
  cartao: '#FFFFFF',
  texto: '#17151F',
  suave: '#6F6A80',
  linha: '#ECEAF3',
  linhaForte: '#D3CFE2',
  destaque: '#8B5CF6',
  destaqueGradiente: ['#8B5CF6', '#EC4899'],
  destaqueTexto: '#7C3AED',
  sobreDestaque: '#FFFFFF',
  destaqueSuave: '#EFE7FE',
  destaqueSombra: 'rgba(139,92,246,0.35)',
  eu: '#7C3AED',
  par: '#EC4899',
  perigo: PERIGO.claro,
  barraTabs: '#FFFFFFEE',
  foto: ['#C4B5FD', '#8B5CF6', '#EC4899'],
} satisfies Bruto;

const salviaClaro = {
  fundo: '#F5F6F2',
  cartao: '#FFFFFF',
  texto: '#1A1F1B',
  suave: '#6A736C', // #6B746D do HTML, 1 tom abaixo para 4,5 sobre o fundo
  linha: '#E6E9E3',
  linhaForte: '#CDD3CA',
  destaque: '#2F6B55',
  destaqueTexto: '#2F6B55',
  sobreDestaque: '#FFFFFF',
  destaqueSuave: '#DFEDE5',
  destaqueSombra: 'rgba(47,107,85,0.3)',
  eu: '#2F6B55',
  par: '#E58E6C',
  perigo: PERIGO.claro,
  barraTabs: '#FFFFFFEE',
  foto: ['#F3C7A8', '#E58E6C', '#5E8F76'],
} satisfies Bruto;

// Nas variantes escuras do HTML, o que não é redefinido herda do claro
// (destaque, sobreDestaque, destaqueSombra, eu, par, foto).
function comTextos(c: Bruto, extra: Pick<Cores, 'letraAcao' | 'tintaEscura'>): Cores {
  return {
    ...c,
    ...extra,
    euTexto: ajustarParaContraste(c.eu, c.cartao),
    parTexto: ajustarParaContraste(c.par, c.cartao),
  };
}

const BRUTOS: TemaDef<Bruto>[] = [
  {
    id: 'linho',
    nome: 'Linho & Coral',
    // Opção 2 do Roberto: coral das maquetas com letra escura.
    letraAcao: 'escura',
    claro: linhoClaro,
    escuro: {
      ...linhoClaro,
      fundo: '#141210',
      cartao: '#1E1B18',
      texto: '#F6F1EC',
      suave: '#A39A91',
      linha: '#2B2723',
      linhaForte: '#4A433C',
      destaqueTexto: '#FF8A73',
      destaqueSuave: '#3A221C',
      barraTabs: '#1A1714',
      perigo: PERIGO_LINHO.escuro,
    },
  },
  {
    id: 'lilas',
    nome: 'Lilás ao Anoitecer',
    // Como nas maquetas: letra branca no gradiente (as paragens escurecem só o necessário).
    letraAcao: 'clara',
    claro: lilasClaro,
    escuro: {
      ...lilasClaro,
      fundo: '#0F0E14',
      cartao: '#1A1822',
      texto: '#F4F2FA',
      suave: '#9C97AE',
      linha: '#272433',
      linhaForte: '#3E3A50',
      destaqueTexto: '#C4B5FD',
      destaqueSuave: '#2A2140',
      barraTabs: '#15131C',
      perigo: PERIGO.escuro,
    },
  },
  {
    id: 'salvia',
    nome: 'Sálvia & Pêssego',
    letraAcao: 'auto',
    claro: salviaClaro,
    escuro: {
      ...salviaClaro,
      fundo: '#101412',
      cartao: '#18201C',
      texto: '#EEF3EF',
      suave: '#94A098',
      linha: '#243029',
      linhaForte: '#3A4A41',
      destaque: '#5FB08F',
      destaqueTexto: '#7CCBA9',
      sobreDestaque: '#0B1A13',
      destaqueSuave: '#1D3328',
      barraTabs: '#141A17',
      perigo: PERIGO.escuro,
    },
  },
];

export const TEMAS: TemaDef[] = BRUTOS.map((t) => {
  const extra = { letraAcao: t.letraAcao, tintaEscura: t.claro.texto };
  return { ...t, claro: comTextos(t.claro, extra), escuro: comTextos(t.escuro, extra) };
});

export const TEMA_PADRAO = 'linho';
