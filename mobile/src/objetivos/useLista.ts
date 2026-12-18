// Uma lista pedida à api (objetivos ou contagens) para as rotas de Nós: primeira carga, voltar a pedir
// quando o ecrã ganha foco (ex.: ao voltar do editor) e "Tentar outra vez".
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { traduzirErro } from '../api';

export type EstadoLista<T> = {
  lista: T[];
  /** Para mostrar logo o que acabou de mudar (marcar, apagar), sem esperar por novo pedido. */
  setLista: Dispatch<SetStateAction<T[]>>;
  /** Ainda não chegou nenhuma resposta (nem erro). */
  aCarregar: boolean;
  erro: string | null;
  recarregar: () => Promise<void>;
};

/** `pedir` tem de ser sempre a mesma função (definida fora do componente). */
export function useLista<T>(pedir: () => Promise<T[]>): EstadoLista<T> {
  const [lista, setLista] = useState<T[]>([]);
  const [aCarregar, setACarregar] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  // Só a resposta do pedido mais recente conta.
  const pedido = useRef(0);

  const carregar = useCallback(async () => {
    const n = ++pedido.current;
    const r = await pedir().then(
      (l) => ({ l, erro: null }),
      (e: unknown) => ({ l: null, erro: e }),
    );
    if (n !== pedido.current) return;
    if (r.l) {
      setLista(r.l);
      setErro(null);
    } else {
      setErro(traduzirErro(r.erro));
    }
    setACarregar(false);
  }, [pedir]);

  const recarregar = useCallback(() => {
    setACarregar(true);
    setErro(null);
    return carregar();
  }, [carregar]);

  // Primeira carga. Os estados só mudam quando a resposta chega.
  useEffect(() => {
    let vivo = true;
    void Promise.resolve().then(() => (vivo ? carregar() : undefined));
    return () => {
      vivo = false;
    };
  }, [carregar]);

  // Ao voltar a este ecrã (ex.: do editor para a lista), o que mudou lá já aparece cá.
  // O primeiro foco é o de abrir, que a primeira carga já trata.
  const jaTeveFoco = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (jaTeveFoco.current) void carregar();
      jaTeveFoco.current = true;
    }, [carregar]),
  );

  return { lista, setLista, aCarregar, erro, recarregar };
}
