// Parâmetros deste telemóvel, agrupados por área da app (Diário, Momentos, …). Como o tema, cada
// pessoa escolhe os seus e não muda nada ao par. Para juntar um parâmetro novo:
//   1. pô-lo em `Parametros` e em `PARAMETROS_PADRAO`;
//   2. validá-lo em `ler` (valores antigos ou estragados voltam ao padrão);
//   3. mostrá-lo no grupo da área certa em src/ecras/Parametros.tsx.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Parametros = {
  /** Momentos: na lista, as fotos de cada momento passam sozinhas, como slides. */
  momentosSlides: boolean;
  /** Momentos: segundos de cada foto nos slides. */
  momentosSlidesSegundos: number;
};

/** Segundos que se podem escolher para cada foto dos slides. */
export const SEGUNDOS_SLIDES = [3, 5, 8, 10] as const;

export const PARAMETROS_PADRAO: Parametros = {
  momentosSlides: false,
  momentosSlidesSegundos: 5,
};

const CHAVE = 'parametros.v1';

/** Lê o que está guardado; o que faltar ou não for válido fica com o padrão. */
export function ler(texto: string | null): Parametros {
  let j: Record<string, unknown> = {};
  try {
    const v: unknown = texto ? JSON.parse(texto) : {};
    if (v && typeof v === 'object') j = v as Record<string, unknown>;
  } catch {
    // Estragado: fica tudo no padrão.
  }
  const p = { ...PARAMETROS_PADRAO };
  if (typeof j.momentosSlides === 'boolean') p.momentosSlides = j.momentosSlides;
  if (SEGUNDOS_SLIDES.includes(j.momentosSlidesSegundos as (typeof SEGUNDOS_SLIDES)[number])) {
    p.momentosSlidesSegundos = j.momentosSlidesSegundos as number;
  }
  return p;
}

type Valor = {
  parametros: Parametros;
  /** Muda um ou mais parâmetros e guarda-os neste telemóvel. */
  mudar: (parcial: Partial<Parametros>) => void;
};

const Contexto = createContext<Valor>({ parametros: PARAMETROS_PADRAO, mudar: () => {} });

export function ParametrosProvider({ children }: { children: ReactNode }) {
  const [parametros, setParametros] = useState<Parametros>(PARAMETROS_PADRAO);

  useEffect(() => {
    let vivo = true;
    AsyncStorage.getItem(CHAVE).then(
      (t) => vivo && setParametros(ler(t)),
      () => {},
    );
    return () => {
      vivo = false;
    };
  }, []);

  const mudar = useCallback((parcial: Partial<Parametros>) => {
    setParametros((atual) => {
      const novo = { ...atual, ...parcial };
      AsyncStorage.setItem(CHAVE, JSON.stringify(novo)).catch(() => {});
      return novo;
    });
  }, []);

  const valor = useMemo(() => ({ parametros, mudar }), [parametros, mudar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useParametros(): Valor {
  return useContext(Contexto);
}
