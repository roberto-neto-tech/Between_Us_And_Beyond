// Texto do par ainda por revelar (diário e perguntas às cegas): linhas fictícias desfocadas e uma
// explicação por baixo. Nunca recebe o texto verdadeiro (o servidor nem o envia antes de eu escrever).
import { BlurTargetView, BlurView } from 'expo-blur';
import { useRef, type ComponentRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ajustarParaContraste, useTema } from '../tema';
import { Icone } from './Icone';

/** Larguras das linhas fictícias por baixo do desfoque (fixas: nunca há texto real por baixo). */
export const LINHAS_FICTICIAS = ['100%', '86%', '58%'] as const;

type Props = {
  /** Altura de linha do texto que aqui ficaria (as linhas fictícias ocupam o mesmo espaço). */
  linha: number;
  /** A explicação por baixo (ex.: "Já escreveu. Escreve a tua para ver."). */
  texto: string;
  /** Ainda dá para escrever: a explicação é um convite, no destaque. Senão, uma nota calma. */
  convite: boolean;
};

/** Linhas fictícias desfocadas (fora da acessibilidade) + cadeado e explicação. */
export function TextoEscondido({ linha, texto, convite }: Props) {
  const { c, d, escuro } = useTema();
  const { esp } = d;
  const alvo = useRef<ComponentRef<typeof View>>(null);
  const altura = d.alt.linhaFicticia;
  const cor = convite ? ajustarParaContraste(c.destaqueTexto, c.cartao) : c.suave;
  return (
    <View>
      <View
        testID="bloco-desfocado"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
        // O desfoque passa um pouco das linhas, para as pontas também ficarem suaves.
        style={{ marginHorizontal: -esp.s, borderRadius: d.concentrico(d.raio.cartao, d.esp.l - esp.s), borderCurve: 'continuous', overflow: 'hidden' }}
      >
        <BlurTargetView ref={alvo} style={{ paddingHorizontal: esp.s }}>
          {LINHAS_FICTICIAS.map((largura, i) => (
            <View
              key={i}
              testID={`linha-ficticia-${i}`}
              style={{
                width: largura,
                height: altura,
                borderRadius: altura / 2,
                marginVertical: (linha - altura) / 2,
                backgroundColor: c.linhaForte,
              }}
            />
          ))}
        </BlurTargetView>
        <BlurView
          blurTarget={alvo}
          blurMethod="dimezisBlurViewSdk31Plus"
          intensity={d.desfoque.intensidade}
          // Sem véu de cor visível no claro (o cartão já é claro); no escuro, um véu escuro discreto.
          tint={escuro ? 'dark' : 'default'}
          style={StyleSheet.absoluteFill}
        />
      </View>
      {/* O cadeado fica centrado na 1.ª linha do texto (caixa da altura da linha), mesmo que o texto quebre. */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: esp.xs, marginTop: esp.s }}>
        <View testID="ic-cadeado-par" style={{ width: d.icone.p, height: d.tipo.nota.lineHeight, alignItems: 'center', justifyContent: 'center' }}>
          <Icone nome="cadeado" tamanho={d.icone.xp} cor={cor} />
        </View>
        <Text style={{ ...d.tipo.nota, color: cor, flexShrink: 1 }}>{texto}</Text>
      </View>
    </View>
  );
}
