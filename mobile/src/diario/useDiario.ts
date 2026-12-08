// Estado do diário: dias (com hoje sempre no topo), paginação, procura e escrita.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, traduzirErro, type DiaDiario } from '../api';
import { useSessao } from '../estado/sessao';
import { aoAtualizarDiario } from '../lib/avisos';
import { hojeLocal } from '../lib/datas';
import { definirDonoRascunho } from '../lib/rascunho';

/** Dias por página (o mesmo `p_limite` que `api.diasDiario` pede a `dias_diario`). */
export const POR_PAGINA = 40;

export type EstadoDiario = {
  dias: DiaDiario[];
  /** Hoje (data local) na última carga: o dia que está no topo. */
  hoje: string;
  /** Procura atual (aparada); vazia = lista normal. */
  procura: string;
  carregarMais: () => Promise<void>;
  procurar: (q: string) => Promise<void>;
  recarregar: () => Promise<void>;
  escrever: (dia: string, texto: string) => Promise<void>;
  diasJuntos: number;
  aCarregar: boolean;
  /** Ainda não houve resposta nenhuma (nem erro): não se sabe o que já está escrito. */
  primeiraCarga: boolean;
  aCarregarMais: boolean;
  erro: string | null;
};

const vazio = (dia: string): DiaDiario => ({ dia, meuTexto: null, parEscreveu: false, parTexto: null, parApagado: false });

/** Junta hoje (vazio) à lista, por ordem (mais recente primeiro), se ainda lá não estiver. */
export function comHoje(lista: DiaDiario[], hoje: string): DiaDiario[] {
  if (lista.some((d) => d.dia === hoje)) return lista;
  const i = lista.findIndex((d) => d.dia < hoje);
  const pos = i < 0 ? lista.length : i;
  return [...lista.slice(0, pos), vazio(hoje), ...lista.slice(pos)];
}

export function useDiario(espacoId?: string): EstadoDiario {
  const { userId } = useSessao();
  const [lista, setLista] = useState<DiaDiario[]>([]);
  const [procura, setProcura] = useState('');
  const [haMais, setHaMais] = useState(false);
  const [aCarregar, setACarregar] = useState(true);
  const [primeiraCarga, setPrimeiraCarga] = useState(true);
  const [aCarregarMais, setACarregarMais] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [diasJuntos, setDiasJuntos] = useState(0);
  const [hoje, setHoje] = useState(hojeLocal);
  // Só a resposta do pedido mais recente conta (ex.: procuras seguidas, recarregar a meio de uma página).
  const pedido = useRef(0);
  const procuraAtual = useRef('');

  useEffect(() => {
    definirDonoRascunho(userId);
  }, [userId]);

  const carregar = useCallback(
    async (q: string) => {
      const n = ++pedido.current;
      procuraAtual.current = q;
      const juntos = q ? null : api.diasJuntos(espacoId).catch(() => null);
      // Sem try/catch: os estados só mudam depois da resposta (nunca durante o efeito que carrega).
      const r = await api.diasDiario({ espacoId, antes: undefined, procura: q || undefined }).then(
        (dias) => ({ dias, erro: null }),
        (e: unknown) => ({ dias: null, erro: e }),
      );
      const j = await juntos;
      if (n !== pedido.current) return;
      setHoje(hojeLocal());
      if (r.dias) {
        setLista(r.dias);
        setHaMais(r.dias.length >= POR_PAGINA);
        if (j !== null) setDiasJuntos(j);
        setErro(null);
      } else {
        setErro(traduzirErro(r.erro));
      }
      setACarregar(false);
      setPrimeiraCarga(false);
    },
    [espacoId],
  );

  const recarregar = useCallback(() => {
    setACarregar(true);
    return carregar(procuraAtual.current);
  }, [carregar]);
  const procurar = useCallback(
    (q: string) => {
      const p = q.trim();
      setProcura(p);
      setACarregar(true);
      return carregar(p);
    },
    [carregar],
  );

  const carregarMais = useCallback(async () => {
    const atual = lista;
    if (!haMais || aCarregarMais || aCarregar || atual.length === 0) return;
    const n = pedido.current;
    setACarregarMais(true);
    try {
      const r = await api.diasDiario({ espacoId, antes: atual[atual.length - 1].dia, procura: procuraAtual.current || undefined });
      if (n !== pedido.current) return;
      setLista((a) => {
        const vistos = new Set(a.map((d) => d.dia));
        return [...a, ...r.filter((d) => !vistos.has(d.dia))];
      });
      setHaMais(r.length >= POR_PAGINA);
    } catch (e) {
      if (n === pedido.current) setErro(traduzirErro(e));
    } finally {
      setACarregarMais(false);
    }
  }, [espacoId, lista, haMais, aCarregarMais, aCarregar]);

  const escrever = useCallback(
    async (dia: string, texto: string) => {
      const limpo = texto.trim();
      await api.escreverDiario(dia, limpo);
      // Mostra logo o que se escreveu; o recarregar traz o texto do par (agora revelado) e a contagem.
      setLista((a) => {
        const base = comHoje(a, dia);
        return base.map((d) => (d.dia === dia ? { ...d, meuTexto: limpo } : d));
      });
      await recarregar();
    },
    [recarregar],
  );

  // Primeira carga (e de novo se o espaço mudar). Os estados só mudam quando a resposta chega.
  useEffect(() => {
    let vivo = true;
    void Promise.resolve().then(() => (vivo ? carregar('') : undefined));
    return () => {
      vivo = false;
    };
  }, [carregar]);

  // Avisos com a app aberta e o regresso ao primeiro plano.
  useEffect(() => aoAtualizarDiario(() => void recarregar()), [recarregar]);

  const dias = useMemo(() => (procura ? lista : comHoje(lista, hoje)), [lista, procura, hoje]);

  return { dias, hoje, procura, carregarMais, procurar, recarregar, escrever, diasJuntos, aCarregar, primeiraCarga, aCarregarMais, erro };
}
