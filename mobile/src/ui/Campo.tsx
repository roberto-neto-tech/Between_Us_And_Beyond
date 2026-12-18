import { useState } from 'react';
import { Platform, Text, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';
import { useTema } from '../tema';
import { Icone, type NomeIcone } from './Icone';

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
  /**
   * `codigo`: código de 6 caracteres, letra grande, centrada e espaçada.
   * `mao`: texto de várias linhas na letra manuscrita (diário), a crescer de 144 até `alturaMax`.
   * `longo`: texto de várias linhas na letra normal (ex.: o texto de um momento), igual ao `mao` no resto.
   */
  variante?: 'texto' | 'codigo' | 'mao' | 'longo';
  /** Ícone à esquerda, dentro do campo (ex.: procurar). */
  icone?: NomeIcone;
  /** Sem rótulo visível (o título já o diz); os leitores de ecrã dizem-no na mesma. */
  semRotulo?: boolean;
  /** Altura máxima do campo à mão (depois faz scroll por dentro). */
  alturaMax?: number;
  testID?: string;
};

const ESPACO_LETRAS = 8;
// No web, tira o contorno de foco do navegador: o foco já se vê na borda do tema.
// (`none` só existe no react-native-web; com `outlineWidth: 0` o Chrome desenha-o na mesma.)
const semContorno = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null;

/** Campo de texto: altura 48 (56 no código), raio 14, rótulo visível, borda no destaque com foco. */
export function Campo({ rotulo, valor, aoMudar, aoSubmeter, erro, ajuda, variante = 'texto', icone, semRotulo = false, alturaMax, testID, ...resto }: Props) {
  const { c, d } = useTema();
  const { esp, raio, alt, tipo } = d;
  const [foco, setFoco] = useState(false);
  const codigo = variante === 'codigo';
  const mao = variante === 'mao';
  const longo = variante === 'longo';
  const variasLinhas = mao || longo;
  // No código (campo ao centro), o rótulo e o erro também ficam ao centro.
  const alinhar = codigo ? ({ textAlign: 'center', alignSelf: 'center', maxWidth: d.largura.texto } as const) : null;
  const borda = erro ? c.perigo : foco ? c.destaqueTexto : c.linhaForte;
  // Com foco a borda passa a 2; o recheio perde 1 para o texto não se mexer.
  const largBorda = foco ? 2 : 1;
  const recheio = esp.l - (largBorda - 1);
  return (
    <View style={{ gap: esp.s }}>
      {semRotulo ? null : <Text style={[{ ...tipo.corpoP, color: c.texto }, alinhar]}>{rotulo}</Text>}
      <View>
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
          multiline={variasLinhas}
          {...resto}
          style={[
            {
              ...(variasLinhas ? { minHeight: alt.campoMao, maxHeight: alturaMax } : { height: codigo ? alt.campoCodigo : alt.botao }),
              borderRadius: raio.botao, borderCurve: 'continuous',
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
              : variasLinhas
                ? { ...(mao ? tipo.mao : tipo.paragrafo), textAlignVertical: 'top', paddingTop: esp.m - (largBorda - 1), paddingBottom: esp.m - (largBorda - 1) }
                : tipo.corpo,
            icone ? { paddingLeft: alt.toque - (largBorda - 1) } : null,
            semContorno,
          ]}
        />
        {icone ? (
          // Caixa do ícone (44 × altura do campo) por cima do recheio da esquerda; o ícone fica ao centro (flex).
          <View
            testID="ic-campo"
            pointerEvents="none"
            style={{ position: 'absolute', left: 0, top: 0, width: alt.toque, height: alt.botao, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icone nome={icone} tamanho={d.icone.p} cor={c.suave} />
          </View>
        ) : null}
      </View>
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
