import { useContext, type ReactElement, type ReactNode } from 'react';
import { RefreshControl, SectionList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTema } from '../tema';
import { ComBarraTabs } from './Ecra';

export type Secao<T> = { chave: string; titulo: string | null; dados: T[] };

type Props<T> = {
  secoes: Secao<T>[];
  chave: (item: T) => string;
  item: (item: T) => ReactElement;
  /** Por cima da lista (cabeçalho, título, pesquisa…), com 16 entre blocos. */
  topo?: ReactNode;
  /** Quando não há secções. */
  vazio?: ReactNode;
  /** Por baixo da lista (ex.: a carregar mais). */
  fim?: ReactNode;
  aoChegarAoFim?: () => void;
  aRecarregar?: boolean;
  aoRecarregar?: () => void;
};

/**
 * Ecrã com uma lista comprida por secções (ex.: dias por mês), virtualizada, com as mesmas margens
 * do `Ecra`. Cada bloco (topo, título de secção, item) fica num `testID="ecra"` com 16 de cada lado,
 * que `npm run visual` mede.
 */
export function EcraLista<T>({ secoes, chave, item, topo, vazio, fim, aoChegarAoFim, aRecarregar = false, aoRecarregar }: Props<T>) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const ins = useSafeAreaInsets();
  const baixo = useContext(ComBarraTabs) ? 0 : ins.bottom;
  const lados = { paddingLeft: ins.left + esp.l, paddingRight: ins.right + esp.l };
  return (
    <SectionList
      testID="ecra-scroll"
      style={{ flex: 1, backgroundColor: c.fundo }}
      contentContainerStyle={{ flexGrow: 1, paddingTop: ins.top + esp.s, paddingBottom: baixo + esp.xl }}
      sections={secoes.map((s) => ({ key: s.chave, titulo: s.titulo, data: s.dados }))}
      keyExtractor={chave}
      stickySectionHeadersEnabled={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onEndReached={aoChegarAoFim}
      onEndReachedThreshold={0.5}
      refreshControl={aoRecarregar ? <RefreshControl refreshing={aRecarregar} onRefresh={aoRecarregar} tintColor={c.suave} colors={[c.destaqueTexto]} /> : undefined}
      ListHeaderComponent={
        topo ? (
          <View testID="ecra" style={{ ...lados, gap: esp.l, paddingBottom: esp.l }}>
            {topo}
          </View>
        ) : undefined
      }
      ListEmptyComponent={vazio ? <View testID="ecra" style={lados}>{vazio}</View> : undefined}
      ListFooterComponent={fim ? <View testID="ecra" style={lados}>{fim}</View> : undefined}
      renderSectionHeader={({ section }) =>
        section.titulo ? (
          // 24 para o cartão de cima (16 dele + 8) e 8 para o de baixo: o mês pertence ao que vem a seguir.
          <View testID="ecra" style={lados}>
            <Text accessibilityRole="header" style={{ ...tipo.rotulo, color: c.suave, marginTop: esp.s, marginBottom: esp.s }}>
              {section.titulo}
            </Text>
          </View>
        ) : null
      }
      renderItem={({ item: it }) => (
        <View testID="ecra" style={{ ...lados, paddingBottom: esp.l }}>
          {item(it)}
        </View>
      )}
    />
  );
}
