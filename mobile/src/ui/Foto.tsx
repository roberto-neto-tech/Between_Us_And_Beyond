import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useTema } from '../tema';

type Props = {
  /** A imagem (ex.: `{ uri }` assinado); null enquanto não há URL. */
  fonte: ImageSourcePropType | null;
  /** Largura ÷ altura (ex.: 2 para 2:1, 1 para quadrada). */
  proporcao: number;
  /** Cantos (por defeito, os do cartão). 0 quando o cartão já recorta. */
  raio?: number;
  /** O que os leitores de ecrã dizem (ex.: "Foto 1 de 3"). Sem rótulo, a foto é decorativa. */
  rotulo?: string;
  testID?: string;
};

/**
 * Foto recortada para encher a caixa (cover), com a proporção pedida. Por baixo fica o gradiente
 * das fotos do tema: é o que se vê enquanto carrega, sem URL, ou se a imagem falhar.
 */
export function Foto({ fonte, proporcao, raio, rotulo, testID }: Props) {
  const { c, d } = useTema();
  const [falhou, setFalhou] = useState<ImageSourcePropType | null>(null);
  const mostrar = fonte !== null && falhou !== fonte;
  return (
    <View
      testID={testID}
      accessible={!!rotulo}
      accessibilityRole={rotulo ? 'image' : undefined}
      accessibilityLabel={rotulo}
      style={{ width: '100%', aspectRatio: proporcao, borderRadius: raio ?? d.raio.cartao, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: c.linha }}
    >
      <LinearGradient testID="foto-fundo" colors={c.foto} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {mostrar ? (
        <Image
          testID="foto-imagem"
          source={fonte}
          resizeMode="cover"
          onError={() => setFalhou(fonte)}
          // Medidas explícitas: no web, uma imagem local traz a largura/altura do ficheiro e não esticaria.
          style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
        />
      ) : null}
    </View>
  );
}
