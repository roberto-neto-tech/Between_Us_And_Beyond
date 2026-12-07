import { Text, View } from 'react-native';
import { useTema } from '../tema';

type Props = { titulo: string; subtitulo?: string; testID?: string };

/** Título grande do ecrã (28/800) com subtítulo opcional. */
export function Titulo({ titulo, subtitulo, testID }: Props) {
  const { c, d } = useTema();
  return (
    <View testID={testID}>
      <Text accessibilityRole="header" style={{ ...d.tipo.titulo, color: c.texto }}>
        {titulo}
      </Text>
      {subtitulo ? (
        <Text style={{ ...d.tipo.subtitulo, color: c.suave, marginTop: d.esp.xs }}>{subtitulo}</Text>
      ) : null}
    </View>
  );
}
