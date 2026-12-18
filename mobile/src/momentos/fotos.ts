// Fotos dos momentos: preparar (largura máx. 1600, JPEG 0,8; converte HEIC) e enviar em sequência,
// sem deixar fotos órfãs no armazenamento quando uma falha.
import { manipulateAsync, SaveFormat, type Action } from 'expo-image-manipulator';

/** Largura máxima de uma foto guardada (px). */
export const LARGURA_MAX = 1600;
/** Qualidade do JPEG guardado. */
export const QUALIDADE_JPEG = 0.8;
/** Fotos por momento (o servidor recusa mais). */
export const MAX_FOTOS = 10;

/** Largura máxima da foto do ícone do espaço (px): aparece no máximo a 72 pt. */
export const LARGURA_ICONE = 512;

/**
 * Devolve o URI local de uma cópia pronta a enviar: JPEG 0,8, reduzida a `max` de largura (1600 nos
 * momentos, 512 no ícone do espaço) só se for mais larga (nunca aumenta). Converte sempre, para
 * HEIC/PNG também chegarem em JPEG.
 */
export async function prepararFoto(uri: string, largura: number, max: number = LARGURA_MAX): Promise<string> {
  const acoes: Action[] = largura > max ? [{ resize: { width: max } }] : [];
  const r = await manipulateAsync(uri, acoes, { compress: QUALIDADE_JPEG, format: SaveFormat.JPEG });
  return r.uri;
}

/**
 * Envia as fotos uma a uma (pela ordem) e devolve os caminhos no bucket. Se uma falhar, apaga as
 * que já foram enviadas e relança o erro do envio (mesmo que apagar também falhe).
 */
export async function enviarTodas(
  uris: string[],
  enviar: (uri: string) => Promise<string>,
  apagar: (caminhos: string[]) => Promise<void>,
): Promise<string[]> {
  const enviados: string[] = [];
  try {
    for (const uri of uris) enviados.push(await enviar(uri));
  } catch (e) {
    if (enviados.length > 0) await apagar(enviados).catch(() => {});
    throw e;
  }
  return enviados;
}
