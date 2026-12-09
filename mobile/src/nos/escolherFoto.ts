// Escolha de uma foto da galeria para o ícone do espaço (expo-image-picker), já quadrada.
import * as ImagePicker from 'expo-image-picker';

export type FotoEscolhida = { uri: string; largura?: number };

/** Abre a galeria (uma foto, recortada em quadrado); null se cancelar. */
export async function escolherFotoIcone(): Promise<FotoEscolhida | null> {
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (r.canceled || r.assets.length === 0) return null;
  const a = r.assets[0];
  return { uri: a.uri, largura: a.width || undefined };
}
