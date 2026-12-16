import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useTema } from '../tema';
import { BotaoIcone } from './BotaoIcone';
import { Icone, type NomeIcone } from './Icone';

type Acao = { icone: NomeIcone; rotulo: string; aoPremir: () => void };
type Props = {
  nome: string;
  acao?: Acao;
  /** O ícone do espaço (32×32; ex.: `IconeEspaco`). Sem ele, o coração da app. */
  icone?: ReactNode;
  testID?: string;
};

/** Topo dos ecrãs: ícone do espaço + nome numa linha + ação principal (BotaoIcone 40×40). */
export function Cabecalho({ nome, acao, icone, testID }: Props) {
  const { c, d } = useTema();
  const { esp, alt, raio, tipo } = d;
  return (
    <View testID={testID} style={{ height: alt.cabecalho, flexDirection: 'row', alignItems: 'center', gap: esp.s }}>
      {icone ?? (
        <View
          testID="ic-espaco"
          style={{
            width: alt.iconeEspaco,
            height: alt.iconeEspaco,
            borderRadius: raio.icone, borderCurve: 'continuous',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c.destaqueSuave,
          }}
        >
          <Icone nome="coracao" tamanho={d.icone.p} cor={c.destaqueTexto} />
        </View>
      )}
      <Text numberOfLines={1} style={{ ...tipo.cabecalho, color: c.suave, flex: 1 }}>
        {nome}
      </Text>
      {acao ? <BotaoIcone icone={acao.icone} rotulo={acao.rotulo} aoPremir={acao.aoPremir} /> : null}
    </View>
  );
}
