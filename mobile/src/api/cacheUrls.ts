/** Cache em memória de URLs assinados, válidos até `ttlMs` (por defeito 50 min). */
export function criarCacheUrls(ttlMs = 50 * 60 * 1000, agora: () => number = Date.now) {
  const mapa = new Map<string, { url: string; ate: number }>();
  return {
    obter(caminho: string): string | undefined {
      const e = mapa.get(caminho);
      if (!e) return undefined;
      if (e.ate <= agora()) {
        mapa.delete(caminho);
        return undefined;
      }
      return e.url;
    },
    guardar(caminho: string, url: string) {
      mapa.set(caminho, { url, ate: agora() + ttlMs });
    },
    limpar() {
      mapa.clear();
    },
  };
}
