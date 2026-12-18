// Ícone do espaço do casal (5.11): a foto escolhida, ou o emoji sobre a cor, ou (sem nada escolhido)
// o coração da app. Aparece no topo dos separadores e em Nós, igual para os dois.
import { useEffect, useMemo, useState } from 'react';
import { Image, Text, View, type ImageSourcePropType } from 'react-native';
import { api, type Espaco } from '../api';
import { useEspaco } from '../estado/espaco';
import { corIcone } from '../lib/espaco';
import { useTema } from '../tema';
import { t } from '../textos';
import { Icone } from '../ui';

type Tamanho = 32 | 72;
type Dados = Pick<Espaco, 'iconeEmoji' | 'iconeCor' | 'iconeFoto'>;

/** Letra do emoji para cada tamanho de caixa (fica ao centro pela caixa, nunca por recheio). */
const LETRA: Record<Tamanho, number> = { 32: 18, 72: 40 };

type Props = {
  espaco: Dados | null | undefined;
  tamanho: Tamanho;
  /** A foto (URL assinado ou local), quando o espaço tem uma; null enquanto não há. */
  fonte?: ImageSourcePropType | null;
  testID?: string;
};

export function IconeEspaco({ espaco, tamanho, fonte = null, testID = 'espaco' }: Props) {
  const { c, d } = useTema();
  const raio = tamanho === 32 ? d.raio.icone : d.raio.iconeGrande;
  const [falhou, setFalhou] = useState<ImageSourcePropType | null>(null);
  const caixa = { width: tamanho, height: tamanho, borderRadius: raio, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' } as const;

  if (espaco?.iconeFoto && fonte && falhou !== fonte) {
    return (
      <View testID={`foto-${testID}`} accessible accessibilityRole="image" accessibilityLabel={t('nome_icone_atual')} style={{ ...caixa, overflow: 'hidden', backgroundColor: c.linha }}>
        <Image source={fonte} resizeMode="cover" onError={() => setFalhou(fonte)} style={{ width: tamanho, height: tamanho }} />
      </View>
    );
  }
  if (espaco?.iconeEmoji) {
    return (
      <View testID={`av-${testID}`} accessible accessibilityRole="image" accessibilityLabel={t('nome_icone_atual')} style={{ ...caixa, backgroundColor: corIcone(espaco.iconeCor) }}>
        <Emoji emoji={espaco.iconeEmoji} tamanho={LETRA[tamanho]} cor={c.tintaEscura} />
      </View>
    );
  }
  return (
    <View testID={`ic-${testID}`} accessible accessibilityRole="image" accessibilityLabel={t('nome_icone_atual')} style={{ ...caixa, backgroundColor: c.destaqueSuave }}>
      <Icone nome="coracao" tamanho={tamanho === 32 ? d.icone.p : d.icone.g} cor={c.destaqueTexto} />
    </View>
  );
}

/**
 * Um emoji escolhido pelo casal (conteúdo, não um ícone da interface), centrado pela caixa.
 * `cor` só conta onde o emoji não tem cores próprias; tem de se ler no fundo onde está.
 */
export function Emoji({ emoji, tamanho, cor }: { emoji: string; tamanho: number; cor: string }) {
  return (
    <Text
      allowFontScaling={false}
      style={{ fontSize: tamanho, lineHeight: Math.round(tamanho * 1.25), textAlign: 'center', includeFontPadding: false, color: cor }}
    >
      {emoji}
    </Text>
  );
}

/** URL assinado da foto do ícone (null enquanto não chega ou se falhar: fica o emoji/coração). */
export function useFotoIcone(caminho: string | null | undefined): ImageSourcePropType | null {
  const [url, setUrl] = useState<{ caminho: string; uri: string } | null>(null);
  useEffect(() => {
    if (!caminho) return;
    let vivo = true;
    api.urlsFotos([caminho]).then(
      (r) => {
        if (vivo && r[caminho]) setUrl({ caminho, uri: r[caminho] });
      },
      () => {},
    );
    return () => {
      vivo = false;
    };
  }, [caminho]);
  const uri = caminho && url?.caminho === caminho ? url.uri : null;
  return useMemo(() => (uri ? { uri } : null), [uri]);
}

/** O ícone do espaço ativo (com a foto, se houver), para o cabeçalho dos separadores e Nós. */
export function IconeDoEspaco({ tamanho, testID }: { tamanho: Tamanho; testID?: string }) {
  const { espaco } = useEspaco();
  const fonte = useFotoIcone(espaco?.iconeFoto);
  return <IconeEspaco espaco={espaco} tamanho={tamanho} fonte={fonte} testID={testID} />;
}
