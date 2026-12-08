// Fontes das imagens: caminhos no bucket → URL assinado; fotos novas → o ficheiro local.
import type { ImageSourcePropType } from 'react-native';
import type { FotoEditor } from './tipos';

export function fonteDoCaminho(urls: Record<string, string>, caminho: string): ImageSourcePropType | null {
  const u = urls[caminho];
  return u ? { uri: u } : null;
}

export function fonteDaFoto(urls: Record<string, string>, f: FotoEditor): ImageSourcePropType | null {
  return f.tipo === 'nova' ? { uri: f.uri } : fonteDoCaminho(urls, f.caminho);
}
