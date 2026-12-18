import { Text, View } from 'react-native';
import { useTema } from '../tema';

type Props = { titulo: string; subtitulo?: string; centrado?: boolean; testID?: string };

/** Título grande do ecrã (28/800) com subtítulo opcional. `centrado` nos ecrãs de entrada. */
export function Titulo({ titulo, subtitulo, centrado = false, testID }: Props) {
  const { c, d } = useTema();
  const alinhar = centrado ? ({ textAlign: 'center' } as const) : null;
  // Ao centro, o subtítulo fica numa coluna mais estreita para as linhas não ficarem desequilibradas.
  const coluna = centrado ? ({ maxWidth: d.largura.texto, alignSelf: 'center' } as const) : null;
  return (
    <View testID={testID}>
      <Text accessibilityRole="header" style={[{ ...d.tipo.titulo, color: c.texto }, alinhar]}>
        {titulo}
      </Text>
      {subtitulo ? (
        <Text style={[{ ...(centrado ? d.tipo.paragrafo : d.tipo.subtitulo), color: c.suave, marginTop: centrado ? d.esp.s : d.esp.xs }, alinhar, coluna]}>
          {subtitulo}
        </Text>
      ) : null}
    </View>
  );
}
