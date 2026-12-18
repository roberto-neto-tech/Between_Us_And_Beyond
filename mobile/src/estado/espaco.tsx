import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, type Espaco, type Perfil } from '../api';
import { useSessao } from './sessao';

type Dados = { espaco: Espaco | null; eu: Perfil | null; par: Perfil | null };
type EstadoEspaco = Dados & {
  /** Erro ao carregar (ex.: sem rede). Enquanto houver erro, a app não muda de ecrã sozinha. */
  erro: unknown;
  carregando: boolean;
  recarregar: () => Promise<void>;
};

const VAZIO: Dados = { espaco: null, eu: null, par: null };
const Ctx = createContext<EstadoEspaco | null>(null);

/** Perfil e espaço de quem tem a sessão aberta. `eu` existe mesmo sem espaço (primeira vez). */
export function EspacoProvider({ children }: { children: ReactNode }) {
  const { userId, carregando: aCarregarSessao } = useSessao();
  // `para`: a sessão a que os dados pertencem. Enquanto for diferente da atual, está a carregar
  // (assim nunca há um instante com a sessão nova e os dados da anterior).
  const [estado, setEstado] = useState<{ para: string | null | undefined; dados: Dados; erro: unknown }>({
    para: undefined,
    dados: VAZIO,
    erro: null,
  });
  const pedido = useRef(0);

  const recarregar = useCallback(async () => {
    const n = ++pedido.current;
    const fim = (dados: Dados) => {
      if (n === pedido.current) setEstado({ para: userId, dados, erro: null });
    };
    // Um recarregar que falha não apaga o que já se sabia desta sessão: só marca o erro.
    const falhou = (erro: unknown) => {
      if (n === pedido.current) setEstado((a) => ({ para: userId, dados: a.para === userId ? a.dados : VAZIO, erro }));
    };
    if (!userId) return fim(VAZIO);
    try {
      const r = await api.meuEspaco();
      if (r) return fim({ espaco: r.espaco, eu: r.eu, par: r.par });
      fim({ espaco: null, eu: await api.meuPerfil(), par: null });
    } catch (e) {
      falhou(e);
    }
  }, [userId]);

  useEffect(() => {
    if (!aCarregarSessao) void recarregar();
  }, [aCarregarSessao, recarregar]);

  const valor = useMemo<EstadoEspaco>(
    () => ({
      ...estado.dados,
      erro: estado.erro,
      carregando: aCarregarSessao || estado.para !== userId,
      recarregar,
    }),
    [estado, aCarregarSessao, userId, recarregar],
  );
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useEspaco(): EstadoEspaco {
  const v = useContext(Ctx);
  if (!v) throw new Error('useEspaco tem de ser usado dentro de <EspacoProvider>.');
  return v;
}
