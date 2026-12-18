import { createContext, useContext, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTema } from '../tema';

/**
 * `true` dentro dos separadores: a barra de baixo já ocupa a área segura de baixo,
 * por isso o ecrã não a soma outra vez ao espaço do fim.
 */
export const ComBarraTabs = createContext(false);

type Props = {
  children: ReactNode;
  espaco?: number;
  /**
   * Ecrãs curtos sem cabeçalho (entrar, primeira vez): conteúdo ao centro ótico do ecrã
   * (um pouco acima do centro geométrico). Com pouco espaço, faz scroll como os outros.
   */
  centrar?: boolean;
};

/**
 * Corpo de um ecrã com scroll: margens laterais de 16 (mais a área segura) e espaço entre blocos.
 * O conteúdo direto fica no `testID="ecra"`, que `npm run visual` usa para medir as margens.
 */
export function Ecra({ children, espaco, centrar = false }: Props) {
  const { c, d } = useTema();
  const { esp } = d;
  const ins = useSafeAreaInsets();
  const baixo = useContext(ComBarraTabs) ? 0 : ins.bottom;
  return (
    <ScrollView
      testID="ecra-scroll"
      style={{ flex: 1, backgroundColor: c.fundo }}
      contentContainerStyle={{
        flexGrow: 1,
        paddingTop: ins.top + (centrar ? esp.xl : esp.s),
        // Centro ótico: mais folga em baixo do que em cima sobe o bloco 24 pt.
        paddingBottom: baixo + (centrar ? esp.xxxl + esp.xl : esp.xl),
      }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets
    >
      <View
        testID="ecra"
        style={{
          paddingLeft: ins.left + esp.l,
          paddingRight: ins.right + esp.l,
          gap: espaco ?? esp.l,
          flexGrow: centrar ? 1 : undefined,
          justifyContent: centrar ? 'center' : undefined,
        }}
      >
        {children}
      </View>
    </ScrollView>
  );
}
