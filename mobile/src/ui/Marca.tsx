import { View } from 'react-native';
import { useTema } from '../tema';
import { Icone } from './Icone';

/** Ícone grande da app (72×72, coração de 36 centrado pela caixa). Fica ao centro da linha. */
export function Marca({ testID = 'ic-marca' }: { testID?: string }) {
  const { c, d } = useTema();
  const { alt, raio } = d;
  return (
    <View style={{ alignItems: 'center' }}>
      <View
        testID={testID}
        style={{
          width: alt.iconeMarca,
          height: alt.iconeMarca,
          borderRadius: raio.iconeGrande, borderCurve: 'continuous',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: c.destaqueSuave,
        }}
      >
        <Icone nome="coracao" tamanho={d.icone.g} cor={c.destaqueTexto} />
      </View>
    </View>
  );
}
