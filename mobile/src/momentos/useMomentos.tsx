// Estado dos momentos, partilhado pela lista, pelo detalhe e pelo editor (app/(tabs)/momentos/_layout.tsx).
// Gravar: envia as fotos novas uma a uma (`enviarTodas`) → `guardarMomento`; se gravar falhar,
// apaga as fotos novas; depois de gravar, apaga as fotos que se tiraram do momento.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, traduzirErro, type Momento } from '../api';
import { aoAtualizarDiario } from '../lib/avisos';
import { t } from '../textos';
import { enviarTodas } from './fotos';
import type { AoProgresso, DadosMomento, FotoEditor } from './tipos';

/** O envio das fotos falhou (nada ficou guardado). */
export class ErroEnvioFotos extends Error {
  causa: unknown;
  constructor(causa: unknown) {
    super('fotos_nao_enviadas');
    this.name = 'ErroEnvioFotos';
    this.causa = causa;
  }
}

/** Texto para mostrar no editor quando gravar falha. */
export function erroAoGuardar(e: unknown): string {
  return e instanceof ErroEnvioFotos ? t('momentos_erro_fotos') : traduzirErro(e);
}

export type EntradaMomento = DadosMomento & { id?: string; fotos: FotoEditor[] };

export type EstadoMomentos = {
  momentos: Momento[];
  /** URLs assinados já pedidos, por caminho. */
  urls: Record<string, string>;
  /** Ainda não houve resposta nenhuma. */
  primeiraCarga: boolean;
  erro: string | null;
  recarregar: () => Promise<void>;
  /** Pede os URLs que faltam (sem erro: a foto fica no gradiente se falhar). */
  pedirUrls: (caminhos: string[]) => void;
  guardar: (e: EntradaMomento, aoProgresso?: AoProgresso) => Promise<Momento>;
  apagar: (id: string) => Promise<void>;
};

/** Mais recente primeiro (como `api.momentos`). */
function ordenar(lista: Momento[]): Momento[] {
  return [...lista].sort((a, b) => (a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : 0));
}

export function useEstadoMomentos(espacoId?: string): EstadoMomentos {
  const [momentos, setMomentos] = useState<Momento[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [primeiraCarga, setPrimeiraCarga] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const pedido = useRef(0);
  // Caminhos já pedidos (ou a caminho), para não pedir duas vezes.
  const pedidos = useRef(new Set<string>());

  const pedirUrls = useCallback((caminhos: string[]) => {
    const faltam = caminhos.filter((c) => !pedidos.current.has(c));
    if (faltam.length === 0) return;
    for (const c of faltam) pedidos.current.add(c);
    api.urlsFotos(faltam).then(
      (r) => setUrls((a) => ({ ...a, ...r })),
      () => {
        // Volta a poder pedir-se da próxima vez.
        for (const c of faltam) pedidos.current.delete(c);
      },
    );
  }, []);

  const carregar = useCallback(async () => {
    const n = ++pedido.current;
    const r = await api.momentos(espacoId).then(
      (lista) => ({ lista, erro: null }),
      (e: unknown) => ({ lista: null, erro: e }),
    );
    if (n !== pedido.current) return;
    if (r.lista) {
      setMomentos(r.lista);
      setErro(null);
      // Os URLs assinados duram 1 h: a cada carga, pede-se outra vez (a api tem cache de 50 min).
      pedidos.current.clear();
      pedirUrls(r.lista.flatMap((m) => m.fotos.slice(0, 1)));
    } else {
      setErro(traduzirErro(r.erro));
    }
    setPrimeiraCarga(false);
  }, [espacoId, pedirUrls]);

  useEffect(() => {
    let vivo = true;
    void Promise.resolve().then(() => (vivo ? carregar() : undefined));
    return () => {
      vivo = false;
    };
  }, [carregar]);

  // Regresso ao primeiro plano (e avisos): pode haver momentos novos do par.
  useEffect(() => aoAtualizarDiario(() => void carregar()), [carregar]);

  const guardar = useCallback(
    async ({ id, fotos, ...dados }: EntradaMomento, aoProgresso?: AoProgresso) => {
      const anterior = id ? momentos.find((m) => m.id === id) : undefined;
      const novas = fotos.filter((f) => f.tipo === 'nova');
      const larguras = new Map(novas.map((f) => [f.uri, f.largura]));
      let i = 0;
      let enviadas: string[];
      try {
        enviadas = await enviarTodas(
          novas.map((f) => f.uri),
          (uri) => {
            aoProgresso?.(++i, novas.length);
            return api.enviarFoto(uri, larguras.get(uri));
          },
          api.apagarFotos,
        );
      } catch (e) {
        throw new ErroEnvioFotos(e);
      }
      let k = 0;
      const caminhos = fotos.map((f) => (f.tipo === 'guardada' ? f.caminho : enviadas[k++]));
      let gravado: Momento;
      try {
        gravado = await api.guardarMomento({ id, ...dados, fotos: caminhos, extra: anterior?.extra ?? {} });
      } catch (e) {
        if (enviadas.length > 0) await api.apagarFotos(enviadas).catch(() => {});
        throw e;
      }
      if (anterior) {
        const ficam = new Set(caminhos);
        const sairam = anterior.fotos.filter((c) => !ficam.has(c));
        if (sairam.length > 0) void api.apagarFotos(sairam).catch(() => {});
      }
      setMomentos((a) => ordenar([gravado, ...a.filter((m) => m.id !== gravado.id)]));
      pedirUrls(gravado.fotos);
      return gravado;
    },
    [momentos, pedirUrls],
  );

  const apagar = useCallback(
    async (id: string) => {
      const m = momentos.find((x) => x.id === id);
      await api.apagarMomento(id);
      setMomentos((a) => a.filter((x) => x.id !== id));
      // O momento já não existe: as fotos ficam sem dono; apagam-se sem esperar.
      if (m && m.fotos.length > 0) void api.apagarFotos(m.fotos).catch(() => {});
    },
    [momentos],
  );

  return useMemo(
    () => ({ momentos, urls, primeiraCarga, erro, recarregar: carregar, pedirUrls, guardar, apagar }),
    [momentos, urls, primeiraCarga, erro, carregar, pedirUrls, guardar, apagar],
  );
}

const Ctx = createContext<EstadoMomentos | null>(null);

export function MomentosProvider({ espacoId, children }: { espacoId?: string; children: ReactNode }) {
  const estado = useEstadoMomentos(espacoId);
  return <Ctx.Provider value={estado}>{children}</Ctx.Provider>;
}

export function useMomentos(): EstadoMomentos {
  const v = useContext(Ctx);
  if (!v) throw new Error('useMomentos fora do MomentosProvider');
  return v;
}
