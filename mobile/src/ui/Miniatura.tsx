import { Pressable, Text, View, type ImageSourcePropType } from 'react-native';
import { ajustarParaContraste, useTema } from '../tema';
import { useFocoVisivel } from './foco';
import { Foto } from './Foto';
import { Icone } from './Icone';

type Props = {
  fonte: ImageSourcePropType | null;
  /** Rótulo da foto (ex.: "Foto 2 de 5"). */
  rotulo: string;
  /** Com isto, mostra o botão de remover a foto (canto de cima, à direita). */
  aoRemover?: () => void;
  /** O que os leitores de ecrã dizem no botão de remover (ex.: "Remover a foto 2"). */
  rotuloRemover?: string;
  testID?: string;
};

/** Foto quadrada pequena (grelha do editor), com um botão para a tirar. */
export function Miniatura({ fonte, rotulo, aoRemover, rotuloRemover, testID }: Props) {
  const { c, d } = useTema();
  return (
    <View testID={testID} style={{ width: '100%' }}>
      <Foto fonte={fonte} proporcao={d.proporcao.miniatura} raio={d.raio.botao} rotulo={rotulo} />
      {aoRemover ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={rotuloRemover ?? rotulo}
          onPress={aoRemover}
          // Alvo de 44 no canto; o círculo (28) fica a 8 das bordas da foto.
          style={({ pressed }) => ({
            position: 'absolute',
            top: 0,
            right: 0,
            width: d.alt.toque,
            height: d.alt.toque,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <View
            testID="ic-remover"
            style={{
              width: d.alt.remover,
              height: d.alt.remover,
              borderRadius: d.alt.remover / 2,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: c.cartao,
              borderWidth: 1,
              borderColor: c.linhaForte,
            }}
          >
            <Icone nome="fechar" tamanho={d.icone.xp} cor={c.texto} />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

type PropsAdicionar = { titulo: string; rotulo?: string; aoPremir: () => void; testID?: string };

/** Quadrado tracejado para juntar fotos: ícone ao centro e o título por baixo. */
export function MiniaturaAdicionar({ titulo, rotulo, aoPremir, testID }: PropsAdicionar) {
  const { c, d } = useTema();
  const foco = useFocoVisivel();
  const cor = ajustarParaContraste(c.destaqueTexto, c.cartao);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={rotulo ?? titulo}
      onPress={aoPremir}
      {...foco.props}
      style={({ pressed }) => [
        {
          width: '100%',
          aspectRatio: 1,
          borderRadius: d.raio.botao, borderCurve: 'continuous',
          borderWidth: 1,
          borderStyle: 'dashed',
          borderColor: c.linhaForte,
          backgroundColor: c.cartao,
          alignItems: 'center',
          justifyContent: 'center',
          gap: d.esp.xs,
          opacity: pressed ? 0.7 : 1,
        },
        foco.anel,
      ]}
    >
      <View testID="ic-adicionar-foto" style={{ width: d.alt.iconeEspaco, height: d.alt.iconeEspaco, alignItems: 'center', justifyContent: 'center' }}>
        <Icone nome="momentos" tamanho={d.icone.m} cor={cor} />
      </View>
      <Text style={{ ...d.tipo.corpoP, color: cor }}>{titulo}</Text>
    </Pressable>
  );
}
