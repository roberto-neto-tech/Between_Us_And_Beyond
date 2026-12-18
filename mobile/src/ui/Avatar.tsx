import { Text, View } from 'react-native';
import { useTema } from '../tema';
import { fundoMarcador } from './cores';

type Props = { nome: string; quem: 'eu' | 'par'; tamanho?: 24 | 32 | 72; testID?: string };

const LETRA = { 24: 11, 32: 14, 72: 32 } as const;

/** Círculo com a inicial, centrada pela caixa (flex). `eu`/`par` só como marcador. testID `av-…` (npm run visual mede a inicial). */
export function Avatar({ nome, quem, tamanho = 24, testID }: Props) {
  const { c, f } = useTema();
  const marca = fundoMarcador(quem === 'eu' ? c.eu : c.par, c);
  const inicial = nome.trim().charAt(0).toLocaleUpperCase('pt-PT');
  return (
    <View
      testID={`av-${testID ?? quem}`}
      accessible
      accessibilityRole="image"
      accessibilityLabel={nome}
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: tamanho / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: marca.fundo,
      }}
    >
      <Text
        style={{
          fontFamily: f.xb,
          fontWeight: '800',
          fontSize: LETRA[tamanho],
          lineHeight: Math.round(LETRA[tamanho] * 1.25),
          textAlign: 'center',
          includeFontPadding: false,
          color: marca.texto,
        }}
      >
        {inicial}
      </Text>
    </View>
  );
}
