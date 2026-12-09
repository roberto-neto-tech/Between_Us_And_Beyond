import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { design, fontes } from '../design';
import { gerarTema } from './gerar';
import { NOME_TEMA_MAX } from './paleta';
import { TEMAS, TEMA_PADRAO } from './predefinidos';
import type { Base, Cores, TemaDef, TemaPers } from './tipos';

const CHAVE = 'tema.v1';
export const MAX_PERSONALIZADOS = 5;

export type Modo = 'auto' | 'claro' | 'escuro';
type Guardado = { id: string; modo: Modo; personalizados: TemaPers[] };
const INICIAL: Guardado = { id: TEMA_PADRAO, modo: 'auto', personalizados: [] };

export type ContextoTema = {
  c: Cores;
  d: typeof design;
  f: typeof fontes;
  escuro: boolean;
  temaId: string;
  modo: Modo;
  temas: TemaDef[];
  personalizados: TemaPers[];
  definirTema: (id: string) => Promise<void>;
  definirModo: (m: Modo) => Promise<void>;
  /** Devolve false se já há 5 temas personalizados (e este é novo). */
  guardarPersonalizado: (p: TemaPers) => Promise<boolean>;
  apagarPersonalizado: (id: string) => Promise<void>;
};

const Ctx = createContext<ContextoTema | null>(null);

const BASES: Base[] = ['quente', 'neutra', 'fria'];
const HEX = /^#[0-9A-Fa-f]{6}$/;

function persValido(p: unknown): p is TemaPers {
  if (!p || typeof p !== 'object') return false;
  const o = p as Record<string, unknown>;
  return (
    typeof o.id === 'string' &&
    o.id.length > 0 &&
    typeof o.nome === 'string' &&
    o.nome.trim().length > 0 &&
    o.nome.trim().length <= NOME_TEMA_MAX &&
    BASES.includes(o.base as Base) &&
    [o.destaque, o.eu, o.par].every((c) => typeof c === 'string' && HEX.test(c))
  );
}

function ler(bruto: string | null): Guardado {
  if (!bruto) return INICIAL;
  try {
    const j = JSON.parse(bruto) as Partial<Guardado>;
    const modo: Modo = j.modo === 'claro' || j.modo === 'escuro' ? j.modo : 'auto';
    const personalizados = Array.isArray(j.personalizados) ? j.personalizados.filter(persValido).slice(0, MAX_PERSONALIZADOS) : [];
    const id = typeof j.id === 'string' ? j.id : TEMA_PADRAO;
    const existe = TEMAS.some((t) => t.id === id) || personalizados.some((p) => p.id === id);
    return { id: existe ? id : TEMA_PADRAO, modo, personalizados };
  } catch {
    return INICIAL;
  }
}

export function TemaProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Guardado>(INICIAL);
  const [pronto, setPronto] = useState(false);
  const atual = useRef<Guardado>(INICIAL);
  const carregado = useRef<Promise<void> | null>(null);
  const sistema = useColorScheme();

  const aplicar = useCallback(async (novo: Guardado) => {
    atual.current = novo;
    setEstado(novo);
    try {
      await AsyncStorage.setItem(CHAVE, JSON.stringify(novo));
    } catch {
      // sem armazenamento: o tema fica só em memória
    }
  }, []);

  useEffect(() => {
    carregado.current = (async () => {
      try {
        const g = ler(await AsyncStorage.getItem(CHAVE));
        atual.current = g;
        setEstado(g);
      } catch {
        // sem armazenamento: tema por defeito
      }
      setPronto(true);
    })();
  }, []);

  const depoisDeCarregar = useCallback(async () => {
    await carregado.current;
  }, []);

  const valor = useMemo<ContextoTema>(() => {
    const temas = [...TEMAS, ...estado.personalizados.map(gerarTema)];
    const tema = temas.find((t) => t.id === estado.id) ?? TEMAS[0];
    const escuro = estado.modo === 'auto' ? sistema === 'dark' : estado.modo === 'escuro';
    return {
      c: escuro ? tema.escuro : tema.claro,
      d: design,
      f: fontes,
      escuro,
      temaId: tema.id,
      modo: estado.modo,
      temas,
      personalizados: estado.personalizados,
      definirTema: async (id) => {
        await depoisDeCarregar();
        const g = atual.current;
        if (!TEMAS.some((t) => t.id === id) && !g.personalizados.some((p) => p.id === id)) return;
        await aplicar({ ...g, id });
      },
      definirModo: async (modo) => {
        await depoisDeCarregar();
        await aplicar({ ...atual.current, modo });
      },
      guardarPersonalizado: async (p) => {
        await depoisDeCarregar();
        const g = atual.current;
        const existe = g.personalizados.some((x) => x.id === p.id);
        if (!existe && g.personalizados.length >= MAX_PERSONALIZADOS) return false;
        const personalizados = existe ? g.personalizados.map((x) => (x.id === p.id ? p : x)) : [...g.personalizados, p];
        await aplicar({ ...g, personalizados });
        return true;
      },
      apagarPersonalizado: async (id) => {
        await depoisDeCarregar();
        const g = atual.current;
        await aplicar({
          ...g,
          id: g.id === id ? TEMA_PADRAO : g.id,
          personalizados: g.personalizados.filter((p) => p.id !== id),
        });
      },
    };
  }, [estado, sistema, aplicar, depoisDeCarregar]);

  // Não mostra nada até ler o tema guardado, para não piscar o tema por defeito.
  if (!pronto) return null;
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useTema(): ContextoTema {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTema tem de ser usado dentro de <TemaProvider>.');
  return v;
}

/**
 * Força um tema e/ou modo só para os filhos, sem guardar nada (catálogo, verificação visual e
 * pré-visualizações). `tema` (ex.: um personalizado ainda por guardar) ganha a `temaId`.
 * Ids desconhecidos são ignorados.
 */
type PropsForcado = {
  temaId?: string;
  tema?: TemaDef;
  modo?: 'claro' | 'escuro';
  /** Temas personalizados de exemplo, juntos aos guardados (só para os ecrãs de exemplo). */
  extra?: TemaPers[];
  children: ReactNode;
};

export function TemaForcado({ temaId, tema: dado, modo, extra, children }: PropsForcado) {
  const base = useTema();
  const valor = useMemo<ContextoTema>(() => {
    const comExtra = extra?.length
      ? { ...base, temas: [...base.temas, ...extra.map(gerarTema)], personalizados: [...base.personalizados, ...extra] }
      : base;
    const tema = dado ?? comExtra.temas.find((t) => t.id === temaId) ?? comExtra.temas.find((t) => t.id === base.temaId) ?? TEMAS[0];
    const escuro = modo ? modo === 'escuro' : base.escuro;
    return { ...comExtra, c: escuro ? tema.escuro : tema.claro, escuro, temaId: tema.id, modo: modo ?? base.modo };
  }, [base, temaId, dado, modo, extra]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
