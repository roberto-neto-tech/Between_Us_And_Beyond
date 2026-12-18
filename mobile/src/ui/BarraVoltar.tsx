import { Text, View } from 'react-native';
import { useTema } from '../tema';
import { BotaoIcone } from './BotaoIcone';
import type { NomeIcone } from './Icone';

type Acao = { icone: NomeIcone; rotulo: string; aoPremir: () => void; testID?: string };
type Props = {
  /** O que os leitores de ecrã dizem no botão de voltar (ex.: "Voltar aos momentos"). */
  rotuloVoltar: string;
  aoVoltar: () => void;
  /** `fechar` (×) para sair de um formulário; `voltar` (‹) nos outros. */
  icone?: 'voltar' | 'fechar';
  /** Texto pequeno ao lado do botão (ex.: "Momentos"). */
  titulo?: string;
  /** Ações à direita (BotaoIcone 40×40, suaves). */
  acoes?: Acao[];
  testID?: string;
};

/** Topo dos ecrãs de dentro (detalhe, editor): voltar à esquerda, ações à direita, 40 de altura. */
export function BarraVoltar({ rotuloVoltar, aoVoltar, icone = 'voltar', titulo, acoes = [], testID }: Props) {
  const { c, d } = useTema();
  return (
    <View testID={testID} style={{ height: d.alt.cabecalho, flexDirection: 'row', alignItems: 'center', gap: d.esp.s }}>
      <BotaoIcone icone={icone} rotulo={rotuloVoltar} aoPremir={aoVoltar} variante="suave" testID={`ic-${icone}`} />
      <Text numberOfLines={1} style={{ ...d.tipo.cabecalho, color: c.suave, flex: 1 }}>
        {titulo ?? ''}
      </Text>
      {acoes.map((a) => (
        <BotaoIcone key={a.icone} icone={a.icone} rotulo={a.rotulo} aoPremir={a.aoPremir} variante="suave" testID={a.testID ?? `ic-${a.icone}`} />
      ))}
    </View>
  );
}
