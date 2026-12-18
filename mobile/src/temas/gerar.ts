import { ajustarParaContraste, razao } from './contraste';
import { TEMAS } from './predefinidos';
import type { Base, Cores, TemaDef, TemaPers } from './tipos';

type Paleta = Pick<Cores, 'fundo' | 'cartao' | 'texto' | 'suave' | 'linha' | 'linhaForte' | 'barraTabs'>;

const linho = TEMAS[0];
const lilas = TEMAS[1];

const BASES: Record<Base, { claro: Paleta; escuro: Paleta }> = {
  quente: { claro: linho.claro, escuro: linho.escuro },
  fria: { claro: lilas.claro, escuro: lilas.escuro },
  neutra: {
    claro: {
      fundo: '#F6F6F7',
      cartao: '#FFFFFF',
      texto: '#1A1A1C',
      suave: '#6B6B70',
      linha: '#E8E8EA',
      linhaForte: '#D0D0D4',
      barraTabs: '#FFFFFFEE',
    },
    escuro: {
      fundo: '#121212',
      cartao: '#1C1C1E',
      texto: '#F2F2F3',
      suave: '#9E9EA3',
      linha: '#2A2A2D',
      linhaForte: '#3F3F44',
      barraTabs: '#171718',
    },
  },
};

function hex2(n: number): string {
  return Math.round(n).toString(16).padStart(2, '0');
}

function misturar(cor: string, fundo: string, alfa: number): string {
  const c = cor.replace('#', '');
  const f = fundo.replace('#', '');
  const ch = (i: number) => {
    const a = parseInt(c.slice(i, i + 2), 16);
    const b = parseInt(f.slice(i, i + 2), 16);
    return hex2(a * alfa + b * (1 - alfa));
  };
  return `#${ch(0)}${ch(2)}${ch(4)}`.toUpperCase();
}

function rgba(cor: string, a: number): string {
  const c = cor.replace('#', '');
  return `rgba(${parseInt(c.slice(0, 2), 16)},${parseInt(c.slice(2, 4), 16)},${parseInt(c.slice(4, 6), 16)},${a})`;
}

function gerarModo(p: Paleta, perigo: string, t: TemaPers, tintaEscura: string): Cores {
  const branco = '#FFFFFF';
  const escuroTxt = '#111111';
  const sobreDestaque = razao(branco, t.destaque) >= razao(escuroTxt, t.destaque) ? branco : escuroTxt;
  return {
    fundo: p.fundo,
    cartao: p.cartao,
    texto: p.texto,
    suave: p.suave,
    linha: p.linha,
    linhaForte: p.linhaForte,
    barraTabs: p.barraTabs,
    destaque: t.destaque,
    destaqueTexto: ajustarParaContraste(t.destaque, p.cartao),
    sobreDestaque,
    destaqueSuave: misturar(t.destaque, p.cartao, 0.14),
    destaqueSombra: rgba(t.destaque, 0.35),
    eu: t.eu,
    par: t.par,
    euTexto: ajustarParaContraste(t.eu, p.cartao),
    parTexto: ajustarParaContraste(t.par, p.cartao),
    perigo,
    letraAcao: 'auto',
    tintaEscura,
    foto: [misturar(t.destaque, '#FFFFFF', 0.45), t.destaque, t.par],
  };
}

/** Gera as versões clara e escura de um tema personalizado, com contraste AA garantido. */
export function gerarTema(t: TemaPers): TemaDef {
  const b = BASES[t.base];
  return {
    id: t.id,
    nome: t.nome,
    // Personalizados: a regra geral (manter a cor; letra branca ou escura que passe 4,5).
    letraAcao: 'auto',
    claro: gerarModo(b.claro, linho.claro.perigo, t, b.claro.texto),
    escuro: gerarModo(b.escuro, linho.escuro.perigo, t, b.claro.texto),
  };
}
