import { Pressable, Text } from 'react-native';
import { ajustarParaContraste, useTema } from '../tema';
import { useFocoVisivel } from './foco';

type Props = {
  titulo: string;
  /** O que os leitores de ecrã dizem, quando o título sozinho não chega (ex.: "Editar: 6 dez"). */
  rotulo?: string;
  aoPremir: () => void;
  /** `perigo` para ações que apagam (ex.: "Apagar" num tema). */
  variante?: 'destaque' | 'perigo';
  testID?: string;
};

/**
 * Ação calma só com texto (no destaque), para dentro de cartões: "Escrever", "Editar".
 * Ocupa a linha de 24 onde está, mas o alvo de toque tem 44 (margens negativas); o texto fica
 * alinhado com a borda direita do conteúdo.
 */
export function AcaoTexto({ titulo, rotulo, aoPremir, variante = 'destaque', testID }: Props) {
  const { c, d } = useTema();
  const { esp, alt } = d;
  const folga = (alt.toque - alt.chip) / 2;
  const foco = useFocoVisivel();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={rotulo ?? titulo}
      onPress={aoPremir}
      {...foco.props}
      style={({ pressed }) => [
        {
          minHeight: alt.toque,
          minWidth: alt.toque,
          marginVertical: -folga,
          paddingHorizontal: esp.s,
          marginRight: -esp.s,
          borderRadius: d.raio.botao, borderCurve: 'continuous',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.6 : 1,
        },
        foco.anel,
      ]}
    >
      <Text style={{ ...d.tipo.corpoP, color: ajustarParaContraste(variante === 'perigo' ? c.perigo : c.destaqueTexto, c.cartao) }}>{titulo}</Text>
    </Pressable>
  );
}
