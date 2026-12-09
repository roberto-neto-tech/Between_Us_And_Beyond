import { Pressable, Text, View } from 'react-native';
import { useTema } from '../tema';
import { fundoAcao } from './cores';
import { useFocoVisivel } from './foco';

type Props = {
  titulo: string;
  /** Texto pequeno por baixo do título (ex.: "Só se ainda não escreveste."). */
  ajuda?: string;
  valor: boolean;
  aoMudar: (v: boolean) => void;
  desativado?: boolean;
  /** Linha de separação por cima (a partir da 2.ª linha de uma lista). */
  separador?: boolean;
  testID?: string;
};

/**
 * Linha de lista com um interruptor à direita (como a `Linha`, 48 de altura no mínimo). A linha
 * inteira é o alvo de toque e o "switch" para os leitores de ecrã. A bola fica centrada na pista
 * pela caixa (flex), à esquerda (desligado) ou à direita (ligado).
 */
export function Interruptor({ titulo, ajuda, valor, aoMudar, desativado = false, separador = false, testID }: Props) {
  const { c, d } = useTema();
  const { esp, alt, tipo } = d;
  const foco = useFocoVisivel();
  const acao = fundoAcao(c);
  const folga = (alt.pistaAltura - alt.bola) / 2;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={titulo}
      accessibilityHint={ajuda}
      accessibilityState={{ checked: valor, disabled: desativado }}
      disabled={desativado}
      onPress={() => aoMudar(!valor)}
      {...foco.props}
      style={({ pressed }) => [
        {
          minHeight: alt.linha,
          paddingVertical: ajuda ? esp.m : 0,
          flexDirection: 'row',
          alignItems: 'center',
          gap: esp.m,
          borderTopWidth: separador ? 1 : 0,
          borderTopColor: c.linha,
          opacity: desativado ? 0.5 : pressed ? 0.7 : 1,
        },
        foco.anel,
      ]}
    >
      <View style={{ flex: 1, gap: esp.xs }}>
        <Text style={{ ...tipo.corpoP, color: c.texto }}>{titulo}</Text>
        {ajuda ? <Text style={{ ...tipo.ajuda, color: c.suave }}>{ajuda}</Text> : null}
      </View>
      <View
        testID={testID ? `${testID}-pista` : undefined}
        style={{
          width: alt.pistaLargura,
          height: alt.pistaAltura,
          borderRadius: alt.pistaAltura / 2,
          paddingHorizontal: folga,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: valor ? 'flex-end' : 'flex-start',
          backgroundColor: valor ? acao.cor : c.linhaForte,
        }}
      >
        <View
          testID={testID ? `${testID}-bola` : undefined}
          style={{ width: alt.bola, height: alt.bola, borderRadius: alt.bola / 2, backgroundColor: c.cartao, boxShadow: '0px 1px 3px rgba(0,0,0,0.25)' }}
        />
      </View>
    </Pressable>
  );
}
