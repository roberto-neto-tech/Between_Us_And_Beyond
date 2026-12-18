// Estado das perguntas às cegas: o catálogo, as respostas do espaço e as ações. Tudo só em memória:
// as respostas reveladas nunca se guardam no aparelho.
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, traduzirErro, type Pergunta, type RespostaPergunta } from '../api';
import { aoAtualizarDiario } from '../lib/avisos';

export type EstadoPerguntas = {
  /** Como vêm do servidor (inclui a de amanhã): quem mostra filtra com `visivelHoje`. */
  perguntas: Pergunta[];
  /** Por id da pergunta, da resposta mais recente para a mais antiga. */
  respostas: Map<string, RespostaPergunta>;
  aCarregar: boolean;
  erro: string | null;
  recarregar: () => Promise<void>;
  /** Grava a minha resposta (aparada) e recarrega: é aí que chega a do par. Rejeita se falhar. */
  responder: (id: string, texto: string) => Promise<void>;
  /** Cria uma pergunta nossa. Rejeita se falhar. */
  criar: (texto: string) => Promise<void>;
  /** Apaga uma pergunta nossa (minha e sem respostas). Rejeita se falhar. */
  apagar: (id: string) => Promise<void>;
};

const SEM_RESPOSTAS = new Map<string, RespostaPergunta>();

export function usePerguntas(): EstadoPerguntas {
  const [perguntas, setPerguntas] = useState<Pergunta[]>([]);
  const [respostas, setRespostas] = useState(SEM_RESPOSTAS);
  const [aCarregar, setACarregar] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  // Só a resposta do pedido mais recente conta.
  const pedido = useRef(0);
  const perguntasAtuais = useRef(perguntas);
  useEffect(() => {
    perguntasAtuais.current = perguntas;
  }, [perguntas]);

  const carregar = useCallback(async () => {
    const n = ++pedido.current;
    const r = await Promise.all([api.perguntas(), api.respostasPerguntas()]).then(
      ([p, resp]) => ({ p, resp, erro: null }),
      (e: unknown) => ({ p: null, resp: null, erro: e }),
    );
    if (n !== pedido.current) return;
    if (r.p) {
      setPerguntas(r.p);
      setRespostas(new Map(r.resp.map((x) => [x.perguntaId, x])));
      setErro(null);
    } else {
      setErro(traduzirErro(r.erro));
    }
    setACarregar(false);
  }, []);

  const recarregar = useCallback(() => {
    setACarregar(true);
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

  // Ao voltar a este ecrã (ex.: da pergunta para o baralho), o que mudou lá já aparece cá.
  // O primeiro foco é o de abrir, que a primeira carga já trata.
  const jaTeveFoco = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (jaTeveFoco.current) void carregar();
      jaTeveFoco.current = true;
    }, [carregar]),
  );

  // Avisos com a app aberta (o par respondeu) e o regresso ao primeiro plano.
  useEffect(() => aoAtualizarDiario(() => void carregar()), [carregar]);

  const responder = useCallback(
    async (id: string, texto: string) => {
      const limpo = texto.trim();
      await api.responderPergunta(id, limpo);
      // Mostra logo a minha (mesmo que o recarregar falhe); o recarregar traz a do par, agora revelada.
      const agora = new Date().toISOString();
      setRespostas((a) => {
        const atual = a.get(id);
        const p = perguntasAtuais.current.find((x) => x.id === id);
        if (!atual && !p) return a;
        const nova: RespostaPergunta = atual
          ? { ...atual, minha: limpo, minhaEm: agora }
          : { perguntaId: id, baralho: p!.baralho, pergunta: p!.texto, ativa: true, minha: limpo, minhaEm: agora, parRespondeu: false, parResposta: null, parEm: null };
        // A resposta mais recente vem primeiro.
        return new Map([[id, nova], ...[...a].filter(([k]) => k !== id)]);
      });
      await carregar();
    },
    [carregar],
  );

  const criar = useCallback(async (texto: string) => {
    const nova = await api.criarPergunta(texto.trim());
    setPerguntas((a) => [...a.filter((p) => p.id !== nova.id), nova]);
  }, []);

  const apagar = useCallback(
    async (id: string) => {
      try {
        await api.apagarPergunta(id);
      } catch (e) {
        // Alguém respondeu entretanto, ou já não existe: mostra-se o que há agora.
        void carregar();
        throw e;
      }
      setPerguntas((a) => a.filter((p) => p.id !== id));
    },
    [carregar],
  );

  return { perguntas, respostas, aCarregar, erro, recarregar, responder, criar, apagar };
}
