import { LinearGradient } from 'expo-linear-gradient';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTema } from '../tema';
import { fundoAcao } from './cores';
import { Icone, type NomeIcone } from './Icone';

type Props = {
  icone: NomeIcone;
  /** Obrigatório: é o que os leitores de ecrã dizem. */
  rotulo: string;
  aoPremir: () => void;
  /** Toque longo (e clique direito no web): um atalho, ex.: abrir os Parâmetros. */
  aoPremirLongo?: () => void;
  /** O que o toque longo faz, para os leitores de ecrã (ex.: "Abrir os parâmetros"). */
  rotuloLongo?: string;
  /** `destaque` para a ação principal (cabeçalho); `suave` para ações secundárias. */
  variante?: 'destaque' | 'suave';
  testID?: string;
};

/** Botão quadrado 40×40 com um ícone de 22 centrado pela caixa (flex). Alvo de toque 44×44. */
export function BotaoIcone({ icone, rotulo, aoPremir, aoPremirLongo, rotuloLongo, variante = 'destaque', testID }: Props) {
  const { c, d } = useTema();
  const { alt, raio } = d;
  const acao = fundoAcao(c);
  const destaque = variante === 'destaque';
  const folga = (alt.toque - alt.botaoIcone) / 2;
  const id = testID ?? `ic-${icone}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      onPress={aoPremir}
      onLongPress={aoPremirLongo}
      accessibilityActions={aoPremirLongo ? [{ name: 'longpress', label: rotuloLongo }] : undefined}
      onAccessibilityAction={aoPremirLongo ? (e) => e.nativeEvent.actionName === 'longpress' && aoPremirLongo() : undefined}
      {...(Platform.OS === 'web' && aoPremirLongo
        ? {
            onContextMenu: (e: { preventDefault: () => void }) => {
              e.preventDefault();
              aoPremirLongo();
            },
          }
        : {})}
      // A área de toque (44) ultrapassa a caixa (40) sem mudar o espaço que ocupa.
      style={({ pressed }) => ({
        width: alt.toque,
        height: alt.toque,
        margin: -folga,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {/* Sombra num invólucro: a caixa tem overflow hidden (gradiente) e cortá-la-ia. */}
      <View
        style={{
          width: alt.botaoIcone,
          height: alt.botaoIcone,
          borderRadius: raio.botao, borderCurve: 'continuous',
          boxShadow: destaque ? `0px 6px 16px ${c.destaqueSombra}` : undefined,
        }}
      >
        <View
          testID={id}
          style={{
            width: alt.botaoIcone,
            height: alt.botaoIcone,
            borderRadius: raio.botao, borderCurve: 'continuous',
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: destaque ? acao.cor : c.destaqueSuave,
          }}
        >
          {destaque && acao.gradiente ? (
            <LinearGradient
              testID="botao-gradiente"
              colors={acao.gradiente}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <Icone nome={icone} tamanho={d.icone.m} cor={destaque ? acao.texto : c.destaqueTexto} testID={`${id}-svg`} />
        </View>
      </View>
    </Pressable>
  );
}
