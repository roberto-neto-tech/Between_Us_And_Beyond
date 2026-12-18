// Escolha de fotos da galeria do aparelho (expo-image-picker).
import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import type { FotoEditor } from './tipos';

/** Escolhe até `max` fotos da galeria do aparelho (várias de uma vez, pela ordem em que se tocam). */
export async function escolherFotos(max: number): Promise<FotoEditor[]> {
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: max,
    orderedSelection: true,
    // A qualidade final (JPEG 0,8, 1600 px) é decidida ao enviar (prepararFoto).
    quality: 1,
  });
  if (r.canceled) return [];
  return r.assets.map((a) => ({ chave: Crypto.randomUUID(), tipo: 'nova', uri: a.uri, largura: a.width || undefined }));
}
