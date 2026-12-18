// Caixa de ícone: um ícone SVG centrado num quadrado arredondado com o destaque suave.
// Usada no cartão "Quando começou?", no topo das folhas e nos estados vazios.
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTema } from '../tema';
import { Icone, type NomeIcone } from './Icone';

type Props = {
  nome: NomeIcone;
  /** 'm' = 40 (ao lado de texto); 'g' = 48 (topo de folhas e estados vazios). */
  tamanho?: 'm' | 'g';
  /** Tem de começar por "ic-" (o verificador visual mede o centro). O SVG fica com `${testID}-svg`. */
  testID: string;
  estilo?: StyleProp<ViewStyle>;
};

export function IconeCaixa({ nome, tamanho = 'm', testID, estilo }: Props) {
  const { c, d } = useTema();
  const lado = tamanho === 'g' ? d.alt.iconeFolha : d.alt.botaoIcone;
  return (
    <View
      testID={testID}
      style={[
        { width: lado, height: lado, borderRadius: d.raio.botao, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: c.destaqueSuave },
        estilo,
      ]}
    >
      <Icone nome={nome} tamanho={d.icone.m} cor={c.destaqueTexto} testID={`${testID}-svg`} />
    </View>
  );
}
