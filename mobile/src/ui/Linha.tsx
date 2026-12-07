import { Pressable, Text, View, type ViewStyle } from 'react-native';
import { useTema } from '../tema';
import { Icone } from './Icone';

type Props = {
  titulo: string;
  valor?: string;
  /** Com aoPremir, a linha é um botão e mostra a seta. */
  aoPremir?: () => void;
  /** Linha de separação por cima (a partir da 2.ª linha de uma lista). */
  separador?: boolean;
  testID?: string;
};

/** Linha de lista com 48 de altura: título à esquerda, valor e seta à direita. */
export function Linha({ titulo, valor, aoPremir, separador = false, testID }: Props) {
  const { c, d } = useTema();
  const { esp, alt, tipo } = d;
  const estilo: ViewStyle = {
    height: alt.linha,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: esp.s,
    borderTopWidth: separador ? 1 : 0,
    borderTopColor: c.linha,
  };
  const conteudo = (
    <>
      <Text style={{ ...tipo.corpoP, color: c.texto, flexShrink: 1 }}>{titulo}</Text>
      {valor || aoPremir ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.xs, flexShrink: 0 }}>
          {valor ? <Text style={{ ...tipo.corpoP, color: c.suave }}>{valor}</Text> : null}
          {aoPremir ? <Icone nome="seta" tamanho={d.icone.p} cor={c.suave} testID="linha-seta" /> : null}
        </View>
      ) : null}
    </>
  );
  if (!aoPremir) {
    return (
      <View testID={testID} style={estilo}>
        {conteudo}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={valor ? `${titulo}: ${valor}` : titulo}
      onPress={aoPremir}
      style={({ pressed }) => [estilo, pressed ? { opacity: 0.6 } : null]}
    >
      {conteudo}
    </Pressable>
  );
}
