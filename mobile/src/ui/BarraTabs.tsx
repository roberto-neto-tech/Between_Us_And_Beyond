import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTema } from '../tema';
import { useFocoVisivel } from './foco';
import { Icone, type NomeIcone } from './Icone';

export type ItemTab = { chave: string; icone: NomeIcone; rotulo: string };

type Props = {
  itens: ItemTab[];
  /** Chave do separador ativo. */
  ativo: string;
  aoEscolher: (chave: string) => void;
  aoPremirLongo?: (chave: string) => void;
  testID?: string;
};

/** Espessura da linha de cima (como o `border-top: 1px` das maquetas). */
const LINHA = 1;

/**
 * Barra de separadores de baixo (docs/visual/direcoes.html, `.tabs`): colunas iguais, ícone 22 de
 * traço 2 e rótulo 10/700. O ativo distingue-se só pela cor (destaqueTexto; os outros, suave).
 * Sem área segura mede 72, como nas maquetas; com área segura, a margem de baixo é a área segura.
 */
export function BarraTabs({ itens, ativo, aoEscolher, aoPremirLongo, testID }: Props) {
  const { c, d } = useTema();
  const ins = useSafeAreaInsets();
  return (
    <View
      testID={testID}
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: c.barraTabs,
        borderTopWidth: LINHA,
        borderTopColor: c.linha,
        paddingBottom: Math.max(ins.bottom, d.esp.l),
        paddingLeft: ins.left,
        paddingRight: ins.right,
      }}
    >
      {itens.map((it) => (
        <Separador
          key={it.chave}
          item={it}
          ativo={it.chave === ativo}
          aoPremir={() => aoEscolher(it.chave)}
          aoPremirLongo={aoPremirLongo ? () => aoPremirLongo(it.chave) : undefined}
        />
      ))}
    </View>
  );
}

function Separador({ item, ativo, aoPremir, aoPremirLongo }: { item: ItemTab; ativo: boolean; aoPremir: () => void; aoPremirLongo?: () => void }) {
  const { c, d } = useTema();
  const foco = useFocoVisivel();
  const cor = ativo ? c.destaqueTexto : c.suave;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={item.rotulo}
      accessibilityState={{ selected: ativo }}
      onPress={aoPremir}
      onLongPress={aoPremirLongo}
      {...foco.props}
      style={({ pressed }) => [
        {
          flex: 1,
          height: d.alt.barraTabs - d.esp.l - LINHA,
          alignItems: 'center',
          justifyContent: 'center',
          gap: d.esp.xs,
          opacity: pressed ? 0.7 : 1,
        },
        foco.anel ? { ...foco.anel, ...(foco.foco ? { outlineOffset: -2, borderRadius: d.raio.botao } : null) } : null,
      ]}
    >
      <View
        testID={`ic-tab-${item.chave}`}
        style={{ width: d.icone.m, height: d.icone.m, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icone nome={item.icone} tamanho={d.icone.m} cor={cor} testID={`ic-tab-${item.chave}-svg`} />
      </View>
      <Text numberOfLines={1} style={{ ...d.tipo.tab, color: cor }}>
        {item.rotulo}
      </Text>
    </Pressable>
  );
}
