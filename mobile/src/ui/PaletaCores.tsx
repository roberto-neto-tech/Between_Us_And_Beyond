import { Pressable, View } from 'react-native';
import { razao, useTema } from '../tema';
import { tintaEscura } from './cores';
import { useFocoVisivel } from './foco';
import { Icone } from './Icone';

export type CorPaleta = {
  /** O que se guarda (ex.: "#E8634F" ou "lilas"). */
  valor: string;
  /** A cor pintada (hexadecimal). */
  hex: string;
  /** O que os leitores de ecrã dizem (ex.: "Cor lilás"). */
  nome: string;
};

type Props = {
  /** O que os leitores de ecrã dizem do grupo. */
  rotulo: string;
  cores: readonly CorPaleta[];
  /** A escolhida (null: nenhuma da paleta, ex.: um código escrito à mão). */
  valor: string | null;
  aoEscolher: (valor: string) => void;
  /** Amostras por linha; cada coluna tem a mesma largura e a amostra (44) fica ao centro dela. */
  colunas: number;
  testID?: string;
};

/** Amostras de cor redondas de 44 (o próprio alvo de toque), em linhas iguais; a escolhida tem um visto. */
export function PaletaCores({ rotulo, cores, valor, aoEscolher, colunas, testID }: Props) {
  const { d } = useTema();
  const linhas: CorPaleta[][] = [];
  for (let i = 0; i < cores.length; i += colunas) linhas.push(cores.slice(i, i + colunas));
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={rotulo} style={{ gap: d.esp.m }}>
      {linhas.map((linha, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {Array.from({ length: colunas }, (_, j) => (
            <View key={j} style={{ flex: 1, alignItems: 'center' }}>
              {linha[j] ? <Amostra cor={linha[j]} sim={linha[j].valor === valor} aoPremir={() => aoEscolher(linha[j].valor)} /> : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function Amostra({ cor, sim, aoPremir }: { cor: CorPaleta; sim: boolean; aoPremir: () => void }) {
  const { c, d } = useTema();
  const foco = useFocoVisivel();
  const escura = tintaEscura(c);
  const visto = razao('#FFFFFF', cor.hex) >= razao(escura, cor.hex) ? '#FFFFFF' : escura;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={cor.nome}
      accessibilityState={{ checked: sim }}
      onPress={aoPremir}
      {...foco.props}
      style={({ pressed }) => [{ borderRadius: d.alt.amostra / 2, opacity: pressed ? 0.8 : 1 }, foco.anel]}
    >
      <View
        // Só a escolhida tem ícone (as caixas ic- são medidas por `npm run visual`).
        testID={`${sim ? 'ic-' : ''}amostra-${cor.valor.replace('#', '')}`}
        style={{
          width: d.alt.amostra,
          height: d.alt.amostra,
          borderRadius: d.alt.amostra / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: cor.hex,
          // A escolhida tem um anel na cor do texto; as outras, uma linha fina (as cores claras
          // não desaparecem no cartão).
          borderWidth: sim ? 2 : 1,
          borderColor: sim ? c.texto : c.linhaForte,
        }}
      >
        {sim ? <Icone nome="visto" tamanho={d.icone.m} cor={visto} /> : null}
      </View>
    </Pressable>
  );
}
