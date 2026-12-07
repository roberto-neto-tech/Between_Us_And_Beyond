import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTema } from '../tema';

type Props = { children: ReactNode; espaco?: number };

/**
 * Corpo de um ecrã com scroll: margens laterais de 16 (mais a área segura) e espaço entre blocos.
 * O conteúdo direto fica no `testID="ecra"`, que `npm run visual` usa para medir as margens.
 */
export function Ecra({ children, espaco }: Props) {
  const { c, d } = useTema();
  const ins = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.fundo }}
      contentContainerStyle={{ paddingTop: ins.top + d.esp.s, paddingBottom: ins.bottom + d.esp.xl }}
    >
      <View
        testID="ecra"
        style={{ paddingLeft: ins.left + d.esp.l, paddingRight: ins.right + d.esp.l, gap: espaco ?? d.esp.l }}
      >
        {children}
      </View>
    </ScrollView>
  );
}
