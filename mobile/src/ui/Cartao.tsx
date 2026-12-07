import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTema } from '../tema';

type Props = {
  children: ReactNode;
  semPadding?: boolean;
  aoPremir?: () => void;
  /** Rótulo para leitores de ecrã quando o cartão é tocável. */
  rotulo?: string;
  estilo?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Cartao({ children, semPadding = false, aoPremir, rotulo, estilo, testID }: Props) {
  const { c, d } = useTema();
  const base: ViewStyle = {
    backgroundColor: c.cartao,
    borderRadius: d.raio.cartao,
    borderWidth: 1,
    borderColor: c.linha,
    padding: semPadding ? 0 : d.esp.l,
    overflow: semPadding ? 'hidden' : 'visible',
  };
  if (!aoPremir) {
    return (
      <View testID={testID} style={[base, estilo]}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      onPress={aoPremir}
      style={({ pressed }) => [base, estilo, pressed ? { opacity: 0.9 } : null]}
    >
      {children}
    </Pressable>
  );
}
