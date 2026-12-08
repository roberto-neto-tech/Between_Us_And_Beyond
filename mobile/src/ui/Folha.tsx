import type { ReactNode } from 'react';
import { Modal, Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native';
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
  const { c, d } = useTema();
  const { esp, alt, raio, tipo, largura } = d;
  const ins = useSafeAreaInsets();
  return (
    <View
      testID={testID}
      accessibilityViewIsModal
      // No web, o Modal põe o foco no primeiro elemento focável: assim é a folha (e o leitor de ecrã
      // lê o título e o texto primeiro), em vez de o primeiro botão aparecer já com o anel de foco.
      focusable={Platform.OS === 'web'}
      style={{
        ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as ViewStyle) : null),
        backgroundColor: c.cartao,
        borderTopLeftRadius: raio.folha,
        borderTopRightRadius: raio.folha,
        paddingTop: esp.s,
        paddingLeft: ins.left + esp.l,
        paddingRight: ins.right + esp.l,
        paddingBottom: ins.bottom + esp.l,
      }}
    >
      <View
        style={{ alignSelf: 'center', width: alt.pegaLargura, height: alt.pegaAltura, borderRadius: alt.pegaAltura / 2, backgroundColor: c.linhaForte }}
      />
      <View style={{ alignItems: 'center', paddingTop: esp.xl, gap: esp.s }}>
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
              marginBottom: esp.s,
            }}
          >
            <Icone nome={icone} tamanho={d.icone.m} cor={c.destaqueTexto} testID="ic-folha-svg" />
          </View>
        ) : null}
        <Text accessibilityRole="header" style={{ ...tipo.tituloM, color: c.texto, textAlign: 'center', maxWidth: largura.texto }}>
          {titulo}
        </Text>
        {texto ? <Text style={{ ...tipo.paragrafo, color: c.suave, textAlign: 'center', maxWidth: largura.texto }}>{texto}</Text> : null}
      </View>
      {children ? <View style={{ gap: esp.s, marginTop: esp.xl }}>{children}</View> : null}
    </View>
  );
}

type Props = PainelProps & { visivel: boolean; aoFechar: () => void };

/**
 * Folha que sobe de baixo, por cima de um véu (confirmações e pedidos, em vez de alert/confirm).
 * Tocar no véu ou no "voltar" do Android chama `aoFechar`.
 */
export function Folha({ visivel, aoFechar, ...painel }: Props) {
  const { c, escuro } = useTema();
  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={aoFechar} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        {/* Véu: um toque fora da folha fecha-a. Fica fora da acessibilidade e não é um "botão"
            (fechar também se faz com "Agora não"/"Cancelar" e com o voltar do Android). */}
        <View
          testID="folha-veu"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onStartShouldSetResponder={() => true}
          onResponderRelease={aoFechar}
          style={[StyleSheet.absoluteFill, { backgroundColor: veu(c, escuro) }]}
        />
        <FolhaPainel {...painel} />
      </View>
    </Modal>
  );
}
