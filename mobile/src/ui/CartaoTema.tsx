import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { TemaForcado, useTema, type TemaDef } from '../tema';
import { AcaoTexto } from './AcaoTexto';
import { fundoAcao } from './cores';
import { useFocoVisivel } from './foco';
import { Icone } from './Icone';

/** Os textos da miniatura (vêm do ecrã, via t()). */
export type TextosMini = { dia: string; frase: string; botao: string };

type PropsMini = {
  tema: TemaDef;
  modo: 'claro' | 'escuro';
  textos: TextosMini;
  testID?: string;
};

/**
 * Miniatura de um tema, pintada com as cores dele: o fundo, um cartão do diário (dia, as duas
 * pessoas como pontos, a frase na letra manuscrita) e o botão principal. Não é tocável.
 */
export function MiniTema({ tema, modo, textos, testID }: PropsMini) {
  return (
    <TemaForcado tema={tema} modo={modo}>
      <Mini textos={textos} testID={testID} />
    </TemaForcado>
  );
}

function Mini({ textos, testID }: { textos: TextosMini; testID?: string }) {
  const { c, d } = useTema();
  const { esp, raio, alt, tipo } = d;
  const acao = fundoAcao(c);
  const ponto = (cor: string) => <View style={{ width: alt.miniAvatar, height: alt.miniAvatar, borderRadius: alt.miniAvatar / 2, backgroundColor: cor }} />;
  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ backgroundColor: c.fundo, borderRadius: raio.mini, borderCurve: 'continuous', padding: esp.s, gap: esp.s, borderWidth: 1, borderColor: c.linha }}
    >
      <View style={{ backgroundColor: c.cartao, borderRadius: d.concentrico(raio.mini, esp.s), borderCurve: 'continuous', borderWidth: 1, borderColor: c.linha, padding: esp.s, gap: esp.xs }}>
        <Text style={{ ...tipo.mini, color: c.texto }}>{textos.dia}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.xs }}>
          {ponto(c.eu)}
          <Text style={{ ...tipo.maoMini, color: c.texto, flex: 1 }}>{textos.frase}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.xs }}>
          {ponto(c.par)}
          <View style={{ flex: 1, height: alt.miniLinha, borderRadius: alt.miniLinha / 2, backgroundColor: c.linhaForte, marginRight: esp.l }} />
        </View>
      </View>
      <View
        style={{
          height: alt.miniBotao,
          borderRadius: d.concentrico(raio.mini, esp.s), borderCurve: 'continuous',
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: acao.cor,
        }}
      >
        {acao.gradiente ? <LinearGradient colors={acao.gradiente} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
        <Text style={{ ...tipo.mini, color: acao.texto }}>{textos.botao}</Text>
      </View>
    </View>
  );
}

type Acao = { titulo: string; rotulo: string; aoPremir: () => void; perigo?: boolean; testID?: string };

type Props = {
  tema: TemaDef;
  /** A miniatura segue o modo em que a app está. */
  modo: 'claro' | 'escuro';
  textos: TextosMini;
  ativo: boolean;
  aoEscolher: () => void;
  /** Ações por baixo (ex.: "Editar" e "Apagar" nos temas personalizados). */
  acoes?: Acao[];
  testID?: string;
};

/**
 * Cartão de um tema para escolher (botão de opção): miniatura, nome e um visto no ativo, que
 * também tem a borda no destaque. As ações ficam numa linha própria, fora da área de escolher.
 */
export function CartaoTema({ tema, modo, textos, ativo, aoEscolher, acoes = [], testID }: Props) {
  const { c, d } = useTema();
  const { esp, raio, tipo } = d;
  const foco = useFocoVisivel();
  const borda = ativo ? 2 : 1;
  // Com a borda de 2, o recheio perde 1 para nada se mexer ao escolher.
  const recheio = esp.s - (borda - 1);
  const acao = fundoAcao(c);
  return (
    <View
      testID={testID}
      style={{ flex: 1, backgroundColor: c.cartao, borderRadius: raio.cartao, borderCurve: 'continuous', borderWidth: borda, borderColor: ativo ? c.destaqueTexto : c.linha }}
    >
      <Pressable
        accessibilityRole="radio"
        accessibilityLabel={tema.nome}
        accessibilityState={{ checked: ativo }}
        onPress={aoEscolher}
        {...foco.props}
        style={({ pressed }) => [{ flex: 1, padding: recheio, gap: esp.s, borderRadius: d.concentrico(raio.cartao, borda), borderCurve: 'continuous', opacity: pressed ? 0.85 : 1 }, foco.anel]}
      >
        <View>
          <MiniTema tema={tema} modo={modo} textos={textos} />
          {/* O visto fica sobre o canto da miniatura: não tira largura ao nome (todos os cartões com a mesma altura). */}
          {ativo ? (
            <View
              testID="ic-tema-ativo"
              style={{
                position: 'absolute',
                top: -esp.xs,
                right: -esp.xs,
                width: d.alt.avatar,
                height: d.alt.avatar,
                borderRadius: d.alt.avatar / 2,
                borderWidth: borda,
                borderColor: c.cartao,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: acao.cor,
              }}
            >
              <Icone nome="visto" tamanho={d.icone.xp} cor={acao.texto} />
            </View>
          ) : null}
        </View>
        <View style={{ justifyContent: 'center', minHeight: d.alt.avatar, paddingHorizontal: esp.xs }}>
          <Text style={{ ...tipo.corpoP, color: c.texto }}>{tema.nome}</Text>
        </View>
      </Pressable>
      {acoes.length > 0 ? (
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            height: d.alt.toque,
            // As ações têm 8 de recheio (alvo de 44) e a da direita encosta-se com -8: assim as duas
            // palavras ficam a 12 da borda, alinhadas com o nome.
            paddingLeft: esp.xs,
            paddingRight: esp.m,
            borderTopWidth: 1,
            borderTopColor: c.linha,
          }}
        >
          {acoes.map((a) => (
            <AcaoTexto key={a.titulo} titulo={a.titulo} rotulo={a.rotulo} aoPremir={a.aoPremir} variante={a.perigo ? 'perigo' : undefined} testID={a.testID} />
          ))}
        </View>
      ) : null}
    </View>
  );
}
