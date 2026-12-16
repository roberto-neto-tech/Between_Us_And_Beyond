import { Text, View } from 'react-native';
import { ajustarParaContraste, useTema } from '../tema';
import { Icone, type NomeIcone } from './Icone';

type Props = { texto: string; variante?: 'destaque' | 'neutro'; icone?: NomeIcone; testID?: string };

/** Etiqueta pequena (altura 24). Não é tocável. */
export function Chip({ texto, variante = 'destaque', icone, testID }: Props) {
  const { c, d } = useTema();
  const fundo = variante === 'destaque' ? c.destaqueSuave : c.linha;
  const cor = ajustarParaContraste(variante === 'destaque' ? c.destaqueTexto : c.texto, fundo);
  return (
    <View
      testID={testID}
      style={{
        height: d.alt.chip,
        borderRadius: d.raio.chip, borderCurve: 'continuous',
        paddingHorizontal: d.esp.s,
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: d.esp.xs,
        backgroundColor: fundo,
      }}
    >
      {icone ? <Icone nome={icone} tamanho={d.icone.xp} cor={cor} /> : null}
      <Text style={{ ...d.tipo.chip, color: cor }}>{texto}</Text>
    </View>
  );
}
