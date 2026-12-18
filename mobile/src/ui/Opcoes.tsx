import { Pressable, Text, View } from 'react-native';
import { ajustarParaContraste, useTema } from '../tema';
import { useFocoVisivel } from './foco';

type Opcao<V extends string> = { valor: V; texto: string };
type Props<V extends string> = {
  rotulo: string;
  opcoes: readonly Opcao<V>[];
  valor: V | null;
  aoEscolher: (v: V) => void;
  erro?: string | null;
  testID?: string;
};

/** Escolha de uma opção entre poucas (segmentos lado a lado, 48 de altura). */
export function Opcoes<V extends string>({ rotulo, opcoes, valor, aoEscolher, erro, testID }: Props<V>) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const corEscolhida = ajustarParaContraste(c.destaqueTexto, c.destaqueSuave);
  return (
    <View style={{ gap: esp.s }}>
      <Text style={{ ...tipo.corpoP, color: c.texto }}>{rotulo}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={rotulo} style={{ flexDirection: 'row', gap: esp.s }}>
        {opcoes.map((o) => (
          <Segmento
            key={o.valor}
            texto={o.texto}
            sim={o.valor === valor}
            erro={!!erro}
            corEscolhida={corEscolhida}
            aoPremir={() => aoEscolher(o.valor)}
            testID={testID ? `${testID}-${o.valor}` : undefined}
          />
        ))}
      </View>
      {erro ? (
        <Text accessibilityLiveRegion="polite" style={{ ...tipo.ajuda, color: c.perigo }}>
          {erro}
        </Text>
      ) : null}
    </View>
  );
}

type PropsSegmento = { texto: string; sim: boolean; erro: boolean; corEscolhida: string; aoPremir: () => void; testID?: string };

function Segmento({ texto, sim, erro, corEscolhida, aoPremir, testID }: PropsSegmento) {
  const { c, d } = useTema();
  const { esp, raio, alt, tipo } = d;
  const foco = useFocoVisivel();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityLabel={texto}
      accessibilityState={{ checked: sim }}
      onPress={aoPremir}
      {...foco.props}
      style={({ pressed }) => [
        {
          flex: 1,
          height: alt.botao,
          borderRadius: raio.botao, borderCurve: 'continuous',
          borderWidth: 1,
          borderColor: sim ? c.destaqueTexto : erro ? c.perigo : c.linhaForte,
          backgroundColor: sim ? c.destaqueSuave : c.cartao,
          alignItems: 'center',
          justifyContent: 'center',
          // Recheio a sério dos dois lados: o texto nunca encosta à borda.
          paddingHorizontal: esp.m,
          opacity: pressed ? 0.85 : 1,
        },
        foco.anel,
      ]}
    >
      <Text style={{ ...tipo.botao, color: sim ? corEscolhida : c.texto }}>{texto}</Text>
    </Pressable>
  );
}
