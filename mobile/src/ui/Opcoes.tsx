import { Pressable, Text, View } from 'react-native';
import { ajustarParaContraste, useTema } from '../tema';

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
  const { esp, raio, alt, tipo } = d;
  const corEscolhida = ajustarParaContraste(c.destaqueTexto, c.destaqueSuave);
  return (
    <View style={{ gap: esp.s }}>
      <Text style={{ ...tipo.corpoP, color: c.texto }}>{rotulo}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={rotulo} style={{ flexDirection: 'row', gap: esp.s }}>
        {opcoes.map((o) => {
          const sim = o.valor === valor;
          return (
            <Pressable
              key={o.valor}
              testID={testID ? `${testID}-${o.valor}` : undefined}
              accessibilityRole="radio"
              accessibilityLabel={o.texto}
              accessibilityState={{ checked: sim }}
              onPress={() => aoEscolher(o.valor)}
              style={({ pressed }) => ({
                flex: 1,
                height: alt.botao,
                borderRadius: raio.botao,
                borderWidth: 1,
                borderColor: sim ? c.destaqueTexto : erro ? c.perigo : c.linhaForte,
                backgroundColor: sim ? c.destaqueSuave : c.cartao,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Text style={{ ...tipo.botao, color: sim ? corEscolhida : c.texto }}>{o.texto}</Text>
            </Pressable>
          );
        })}
      </View>
      {erro ? (
        <Text accessibilityLiveRegion="polite" style={{ ...tipo.erro, color: c.perigo }}>
          {erro}
        </Text>
      ) : null}
    </View>
  );
}
