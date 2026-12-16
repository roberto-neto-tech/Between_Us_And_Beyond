import { Text, View } from 'react-native';
import { useTema } from '../tema';

type Props = { codigo: string; testID?: string };

/** Código de convite em caixas (uma por caráter), cada letra centrada pela caixa (flex). */
export function Codigo({ codigo, testID }: Props) {
  const { c, d } = useTema();
  const { esp, raio, alt, tipo } = d;
  const letras = [...codigo];
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={`Código: ${letras.join(' ')}`}
      style={{ flexDirection: 'row', justifyContent: 'center', gap: esp.s }}
    >
      {letras.map((l, i) => (
        <View
          key={i}
          testID={`codigo-${i}`}
          style={{
            width: alt.caixaCodigo,
            height: alt.campoCodigo,
            borderRadius: raio.botao, borderCurve: 'continuous',
            borderWidth: 1,
            borderColor: c.linhaForte,
            backgroundColor: c.cartao,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ ...tipo.codigo, color: c.texto }}>{l}</Text>
        </View>
      ))}
    </View>
  );
}
