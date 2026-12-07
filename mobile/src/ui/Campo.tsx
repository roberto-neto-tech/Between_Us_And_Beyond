import { useState } from 'react';
import { Platform, Text, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';
import { useTema } from '../tema';

type Repassados = Pick<
  TextInputProps,
  | 'placeholder'
  | 'keyboardType'
  | 'autoCapitalize'
  | 'autoComplete'
  | 'autoCorrect'
  | 'textContentType'
  | 'maxLength'
  | 'returnKeyType'
  | 'autoFocus'
  | 'editable'
>;

type Props = Repassados & {
  /** Rótulo visível por cima do campo (e o que os leitores de ecrã dizem). */
  rotulo: string;
  valor: string;
  aoMudar: (texto: string) => void;
  aoSubmeter?: () => void;
  /** Texto de ajuda por baixo (suave), quando não há erro. */
  ajuda?: string | null;
  /** Texto de erro por baixo, no perigo. */
  erro?: string | null;
  /** `codigo`: código de 6 caracteres, letra grande, centrada e espaçada. */
  variante?: 'texto' | 'codigo';
  testID?: string;
};

const ESPACO_LETRAS = 8;
// No web, tira o contorno de foco do navegador: o foco já se vê na borda do tema.
// (`none` só existe no react-native-web; com `outlineWidth: 0` o Chrome desenha-o na mesma.)
const semContorno = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null;

/** Campo de texto: altura 48 (56 no código), raio 14, rótulo visível, borda no destaque com foco. */
export function Campo({ rotulo, valor, aoMudar, aoSubmeter, erro, ajuda, variante = 'texto', testID, ...resto }: Props) {
  const { c, d } = useTema();
  const { esp, raio, alt, tipo } = d;
  const [foco, setFoco] = useState(false);
  const codigo = variante === 'codigo';
  // No código (campo ao centro), o rótulo e o erro também ficam ao centro.
  const alinhar = codigo ? ({ textAlign: 'center', alignSelf: 'center', maxWidth: d.largura.texto } as const) : null;
  const borda = erro ? c.perigo : foco ? c.destaqueTexto : c.linhaForte;
  // Com foco a borda passa a 2; o recheio perde 1 para o texto não se mexer.
  const largBorda = foco ? 2 : 1;
  const recheio = esp.l - (largBorda - 1);
  return (
    <View style={{ gap: esp.s }}>
      <Text style={[{ ...tipo.corpoP, color: c.texto }, alinhar]}>{rotulo}</Text>
      <TextInput
        testID={testID}
        accessibilityLabel={rotulo}
        accessibilityHint={erro ?? undefined}
        value={valor}
        onChangeText={aoMudar}
        onSubmitEditing={aoSubmeter}
        onFocus={() => setFoco(true)}
        onBlur={() => setFoco(false)}
        placeholderTextColor={codigo ? c.linhaForte : c.suave}
        selectionColor={c.destaqueTexto}
        cursorColor={c.destaqueTexto}
        {...resto}
        style={[
          {
            height: codigo ? alt.campoCodigo : alt.botao,
            borderRadius: raio.botao,
            borderWidth: largBorda,
            borderColor: borda,
            backgroundColor: c.cartao,
            color: c.texto,
            paddingVertical: 0,
            paddingHorizontal: recheio,
          },
          codigo
            ? {
                ...tipo.codigo,
                letterSpacing: ESPACO_LETRAS,
                textAlign: 'center',
                // O espaçamento também fica depois da última letra: compensa-se à esquerda.
                paddingLeft: recheio + ESPACO_LETRAS,
                paddingRight: recheio,
              }
            : tipo.corpo,
          semContorno,
        ]}
      />
      {erro ? (
        <Text accessibilityLiveRegion="polite" style={[{ ...tipo.ajuda, color: c.perigo }, alinhar]}>
          {erro}
        </Text>
      ) : ajuda ? (
        <Text accessibilityLiveRegion="polite" style={[{ ...tipo.ajuda, color: c.suave }, alinhar]}>
          {ajuda}
        </Text>
      ) : null}
    </View>
  );
}
