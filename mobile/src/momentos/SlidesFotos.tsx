// Capa de um momento com as fotos a passar sozinhas (Parâmetros → Momentos → Fotos em slide).
// Só passam as fotos que já têm URL; com menos de duas prontas, fica a primeira parada.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useTema } from '../tema';
import { Foto } from '../ui';

type Props = {
  /** Uma por foto do momento (null enquanto não há URL). */
  fontes: (ImageSourcePropType | null)[];
  /** Largura ÷ altura (a da capa). */
  proporcao: number;
  /** Segundos de cada foto. */
  segundos: number;
  /** Em pausa: fica na foto em que está. */
  pausa?: boolean;
  testID?: string;
};

/** Duração do esbatimento entre duas fotos (ms). */
const ESBATER = 600;

export function SlidesFotos({ fontes, proporcao, segundos, pausa = false, testID }: Props) {
  const { d } = useTema();
  const prontas = fontes.filter((f): f is ImageSourcePropType => f !== null);
  const n = prontas.length;
  const [atual, setAtual] = useState(0);
  const [anterior, setAnterior] = useState<number | null>(null);
  const [opacidade] = useState(() => new Animated.Value(1));
  const [semMovimento, setSemMovimento] = useState(false);

  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => vivo && setSemMovimento(v), () => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSemMovimento);
    return () => {
      vivo = false;
      sub.remove();
    };
  }, []);

  // Uma foto a cada `segundos`.
  useEffect(() => {
    if (n < 2 || pausa) return;
    const id = setInterval(() => setAtual((k) => (k + 1) % n), segundos * 1000);
    return () => clearInterval(id);
  }, [n, segundos, pausa]);

  // A foto que sai fica por baixo enquanto a nova aparece; com "Reduzir movimento" muda sem esbater.
  const ultima = useRef(atual);
  useEffect(() => {
    const saiu = ultima.current;
    ultima.current = atual;
    if (saiu === atual || semMovimento) return;
    setAnterior(saiu);
    opacidade.setValue(0);
    const anim = Animated.timing(opacidade, { toValue: 1, duration: ESBATER, useNativeDriver: true });
    anim.start(() => setAnterior(null));
    return () => anim.stop();
  }, [atual, semMovimento, opacidade]);

  const i = n > 0 ? atual % n : 0;
  const capa = n > 0 ? prontas[i] : (fontes[0] ?? null);
  return (
    <View testID={testID}>
      {anterior !== null && n > 0 ? (
        <View style={StyleSheet.absoluteFill}>
          <Foto fonte={prontas[anterior % n]} proporcao={proporcao} raio={0} />
        </View>
      ) : null}
      <Animated.View style={{ opacity: anterior !== null ? opacidade : 1 }}>
        <Foto fonte={capa} proporcao={proporcao} raio={0} testID="capa" />
      </Animated.View>
      {n > 1 ? (
        <View
          testID="slides-pontos"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ position: 'absolute', bottom: d.esp.s, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: d.esp.xs }}
        >
          {prontas.map((_, k) => (
            <View
              key={k}
              testID={k === i ? 'slide-atual' : undefined}
              style={{
                width: d.alt.ponto,
                height: d.alt.ponto,
                borderRadius: d.alt.ponto / 2,
                backgroundColor: k === i ? '#FFFFFF' : 'rgba(255,255,255,0.5)',
                boxShadow: '0px 0px 2px rgba(0,0,0,0.4)',
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
