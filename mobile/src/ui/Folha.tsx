import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTema } from '../tema';
import { veu } from './cores';
import { Icone, type NomeIcone } from './Icone';

type PainelProps = {
  titulo: string;
  texto?: string;
  icone?: NomeIcone;
  /** As ações (Botao), de cima para baixo: a principal primeiro. */
  children?: ReactNode;
  testID?: string;
};

/**
 * Conteúdo de uma folha que sobe de baixo: pega, ícone opcional, título, texto e ações.
 * Usado pela `Folha` (com véu) e, sozinho, no catálogo.
 */
export function FolhaPainel({ titulo, texto, icone, children, testID }: PainelProps) {
  const { c, d, escuro } = useTema();
  const { esp, alt, raio, tipo, largura } = d;
  const ins = useSafeAreaInsets();
  const borda = escuro ? 1 : 0;
  return (
    <View
      testID={testID}
      // No web, o Modal põe o foco no primeiro elemento focável: assim é a folha (e o leitor de ecrã
      // lê o título e o texto primeiro), em vez de o primeiro botão aparecer já com o anel de foco.
      focusable={Platform.OS === 'web'}
      style={{
        ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as ViewStyle) : null),
        backgroundColor: c.cartao,
        borderTopLeftRadius: raio.folha,
        borderTopRightRadius: raio.folha,
        // No escuro, o véu e o cartão ficam muito próximos: uma linha de 1 marca o recorte da folha.
        ...(escuro ? { borderWidth: borda, borderBottomWidth: 0, borderColor: c.linhaForte } : null),
        paddingTop: esp.s,
        // A linha do escuro fica por fora do recheio: o conteúdo continua a 16 das bordas.
        paddingLeft: ins.left + esp.l - borda,
        paddingRight: ins.right + esp.l - borda,
        paddingBottom: ins.bottom + esp.l,
      }}
    >
      <View
        style={{ alignSelf: 'center', width: alt.pegaLargura, height: alt.pegaAltura, borderRadius: alt.pegaAltura / 2, backgroundColor: c.linhaForte }}
      />
      <View style={{ alignItems: 'center', paddingTop: esp.xl }}>
        {icone ? (
          <View
            testID="ic-folha"
            style={{
              width: alt.iconeFolha,
              height: alt.iconeFolha,
              borderRadius: raio.botao,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: c.destaqueSuave,
              marginBottom: esp.l,
            }}
          >
            <Icone nome={icone} tamanho={d.icone.m} cor={c.destaqueTexto} testID="ic-folha-svg" />
          </View>
        ) : null}
        <Text accessibilityRole="header" style={{ ...tipo.tituloM, color: c.texto, textAlign: 'center', maxWidth: largura.texto }}>
          {titulo}
        </Text>
        {texto ? (
          <Text style={{ ...tipo.paragrafo, color: c.suave, textAlign: 'center', maxWidth: largura.texto, marginTop: esp.m }}>{texto}</Text>
        ) : null}
      </View>
      {children ? <View style={{ gap: esp.s, marginTop: esp.xl }}>{children}</View> : null}
    </View>
  );
}

type Props = PainelProps & { visivel: boolean; aoFechar: () => void };

/** Duração da entrada e da saída (ms). */
export const DURACAO_FOLHA = 250;

/**
 * Folha que sobe de baixo, por cima de um véu (confirmações e pedidos, em vez de alert/confirm).
 * O véu aparece aos poucos e a folha sobe (250 ms); com "reduzir movimento", aparece logo.
 * Tocar no véu, o voltar do Android e o gesto de escape do VoiceOver chamam `aoFechar`.
 */
export function Folha({ visivel, aoFechar, ...painel }: Props) {
  const { c, escuro } = useTema();
  const { height } = useWindowDimensions();
  // Fica montada enquanto desce; ao abrir, monta logo (ajuste de estado durante o render).
  const [montada, setMontada] = useState(visivel);
  if (visivel && !montada) setMontada(true);
  const [p] = useState(() => new Animated.Value(0));
  const reduzir = useReduzirMovimento();

  useEffect(() => {
    const anim = Animated.timing(p, {
      toValue: visivel ? 1 : 0,
      duration: reduzir ? 0 : DURACAO_FOLHA,
      easing: visivel ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    anim.start(({ finished }) => {
      if (finished && !visivel) setMontada(false);
    });
    return () => anim.stop();
  }, [visivel, reduzir, p]);

  const subir = p.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });
  return (
    <Modal visible={montada} transparent animationType="none" onRequestClose={aoFechar} statusBarTranslucent navigationBarTranslucent>
      {/* Com um campo na folha, o teclado empurra-a para cima (no Android, o Modal já se ajusta). */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        {/* Véu: um toque fora da folha fecha-a. Fica fora da acessibilidade e não é um "botão"
            (fechar também se faz com "Agora não"/"Cancelar", o voltar do Android e o escape do VoiceOver). */}
        <Animated.View
          testID="folha-veu"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onStartShouldSetResponder={() => true}
          onResponderRelease={aoFechar}
          style={[StyleSheet.absoluteFill, { backgroundColor: veu(c, escuro), opacity: p }]}
        />
        <Animated.View
          testID="folha-corpo"
          accessibilityViewIsModal
          onAccessibilityEscape={aoFechar}
          style={{ transform: [{ translateY: subir }] }}
        >
          <FolhaPainel {...painel} />
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** "Reduzir movimento" do sistema (iOS/Android; no web, prefers-reduced-motion). */
function useReduzirMovimento(): boolean {
  const [reduzir, setReduzir] = useState(false);
  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((r) => vivo && setReduzir(r))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduzir);
    return () => {
      vivo = false;
      sub?.remove();
    };
  }, []);
  return reduzir;
}
