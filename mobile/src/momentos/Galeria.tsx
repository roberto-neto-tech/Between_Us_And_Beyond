// Fotos de um momento: uma a uma, a deslizar na horizontal (4:3), com pontos por baixo.
import { useState } from 'react';
import { ScrollView, View, type ImageSourcePropType } from 'react-native';
import { t } from '../textos';
import { useTema } from '../tema';
import { Foto } from '../ui';

type Props = {
  /** Uma por foto (null enquanto não há URL: fica o gradiente). */
  fontes: (ImageSourcePropType | null)[];
  testID?: string;
};

export function Galeria({ fontes, testID }: Props) {
  const { c, d } = useTema();
  const [largura, setLargura] = useState(0);
  const [atual, setAtual] = useState(0);
  const n = fontes.length;
  if (n === 0) return null;
  const foto = (f: ImageSourcePropType | null, i: number) => (
    <Foto fonte={f} proporcao={d.proporcao.galeria} rotulo={t('momentos_foto_n', { i: i + 1, n })} testID={`galeria-foto-${i}`} />
  );
  if (n === 1) return <View testID={testID}>{foto(fontes[0], 0)}</View>;
  return (
    <View testID={testID} accessibilityLabel={t('momentos_galeria')} style={{ gap: d.esp.m }}>
      <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)} style={{ borderRadius: d.raio.cartao, borderCurve: 'continuous', overflow: 'hidden' }}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(e) => {
            if (largura > 0) setAtual(Math.max(0, Math.min(n - 1, Math.round(e.nativeEvent.contentOffset.x / largura))));
          }}
        >
          {fontes.map((f, i) => (
            <View key={i} style={{ width: largura || undefined }}>
              {foto(f, i)}
            </View>
          ))}
        </ScrollView>
      </View>
      <View testID="galeria-pontos" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', justifyContent: 'center', gap: d.esp.s }}>
        {fontes.map((_, i) => (
          <View
            key={i}
            testID={i === atual ? 'ponto-atual' : undefined}
            style={{ width: d.alt.ponto, height: d.alt.ponto, borderRadius: d.alt.ponto / 2, backgroundColor: i === atual ? c.destaqueTexto : c.linhaForte }}
          />
        ))}
      </View>
    </View>
  );
}
