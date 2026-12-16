import { Pressable, Text, View } from 'react-native';
import { ajustarParaContraste, useTema } from '../tema';
import { useFocoVisivel } from './foco';

type Props = {
  /** O que os leitores de ecrã dizem do grupo (ex.: "Sugestões de categoria"). */
  rotulo: string;
  opcoes: readonly string[];
  /** A opção escolhida (se for uma das sugestões fica marcada). */
  valor: string | null;
  /** Tocar na escolhida devolve null (tira a escolha). */
  aoEscolher: (v: string | null) => void;
  testID?: string;
};

/** Sugestões tocáveis em pílulas de 44 que passam para a linha seguinte (ex.: categorias). */
export function Sugestoes({ rotulo, opcoes, valor, aoEscolher, testID }: Props) {
  const { d } = useTema();
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={rotulo} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: d.esp.s }}>
      {opcoes.map((o) => (
        <Pilula key={o} texto={o} sim={o === valor} aoPremir={() => aoEscolher(o === valor ? null : o)} />
      ))}
    </View>
  );
}

function Pilula({ texto, sim, aoPremir }: { texto: string; sim: boolean; aoPremir: () => void }) {
  const { c, d } = useTema();
  const foco = useFocoVisivel();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={texto}
      accessibilityState={{ checked: sim }}
      onPress={aoPremir}
      {...foco.props}
      style={({ pressed }) => [
        {
          height: d.alt.toque,
          paddingHorizontal: d.esp.l,
          borderRadius: d.raio.chip, borderCurve: 'continuous',
          borderWidth: 1,
          borderColor: sim ? c.destaqueTexto : c.linhaForte,
          backgroundColor: sim ? c.destaqueSuave : c.cartao,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.8 : 1,
        },
        foco.anel,
      ]}
    >
      <Text style={{ ...d.tipo.corpoP, color: sim ? ajustarParaContraste(c.destaqueTexto, c.destaqueSuave) : c.texto }}>{texto}</Text>
    </Pressable>
  );
}
