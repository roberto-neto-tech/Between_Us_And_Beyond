import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTema } from '../tema';
import { useFocoVisivel } from './foco';

type Item = { chave: string; rotulo: string; conteudo: ReactNode };

type Props = {
  /** O que os leitores de ecrã dizem do grupo (ex.: "Emojis"). */
  rotulo: string;
  itens: readonly Item[];
  /** A chave escolhida (null: nenhuma). */
  valor: string | null;
  aoEscolher: (chave: string) => void;
  /** Células por linha, todas quadradas e da mesma largura (no mínimo 44). */
  colunas: number;
  testID?: string;
};

/**
 * Grelha de células quadradas para escolher uma (ex.: o emoji do espaço). O conteúdo de cada célula
 * fica ao centro pela caixa (flex); a escolhida tem a borda e o fundo do destaque.
 */
export function Escolhas({ rotulo, itens, valor, aoEscolher, colunas, testID }: Props) {
  const { d } = useTema();
  const linhas: Item[][] = [];
  for (let i = 0; i < itens.length; i += colunas) linhas.push(itens.slice(i, i + colunas));
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={rotulo} style={{ gap: d.esp.s }}>
      {linhas.map((linha, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: d.esp.s }}>
          {Array.from({ length: colunas }, (_, j) => (
            <View key={j} style={{ flex: 1 }}>
              {linha[j] ? <Celula item={linha[j]} sim={linha[j].chave === valor} aoPremir={() => aoEscolher(linha[j].chave)} /> : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function Celula({ item, sim, aoPremir }: { item: Item; sim: boolean; aoPremir: () => void }) {
  const { c, d } = useTema();
  const foco = useFocoVisivel();
  const borda = sim ? 2 : 1;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={item.rotulo}
      accessibilityState={{ checked: sim }}
      onPress={aoPremir}
      {...foco.props}
      style={({ pressed }) => [
        {
          aspectRatio: 1,
          minHeight: d.alt.toque,
          borderRadius: d.raio.botao, borderCurve: 'continuous',
          borderWidth: borda,
          borderColor: sim ? c.destaqueTexto : c.linha,
          backgroundColor: sim ? c.destaqueSuave : c.cartao,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.8 : 1,
        },
        foco.anel,
      ]}
    >
      {item.conteudo}
    </Pressable>
  );
}
