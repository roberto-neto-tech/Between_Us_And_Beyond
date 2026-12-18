import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '../api';

type EstadoSessao = { userId: string | null; carregando: boolean };

const Ctx = createContext<EstadoSessao>({ userId: null, carregando: true });

/** Sessão atual (Supabase Auth). Sem sessão ou com erro ao ler: `userId` null. */
export function SessaoProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoSessao>({ userId: null, carregando: true });

  useEffect(() => {
    let vivo = true;
    const definir = (userId: string | null) => {
      if (vivo) setEstado((e) => (e.userId === userId && !e.carregando ? e : { userId, carregando: false }));
    };
    api
      .sessao()
      .then((s) => definir(s?.userId ?? null))
      .catch(() => definir(null));
    let desligar = () => {};
    try {
      desligar = api.aoMudarSessao((s) => definir(s?.userId ?? null));
    } catch {
      // Sem backend (demonstração): fica sem sessão.
    }
    return () => {
      vivo = false;
      desligar();
    };
  }, []);

  return <Ctx.Provider value={estado}>{children}</Ctx.Provider>;
}

export const useSessao = () => useContext(Ctx);
