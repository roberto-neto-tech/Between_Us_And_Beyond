import { mascaraData } from '../lib/datas';
import { Campo } from './Campo';

type Props = {
  rotulo: string;
  /** Texto do campo, DD/MM/AAAA (ler com `lerData`). */
  valor: string;
  aoMudar: (texto: string) => void;
  erro?: string | null;
  ajuda?: string | null;
  testID?: string;
};

/** Campo de data escrito à mão (DD/MM/AAAA): teclado numérico e as barras postas sozinhas. */
export function CampoData({ rotulo, valor, aoMudar, erro, ajuda, testID }: Props) {
  return (
    <Campo
      rotulo={rotulo}
      valor={valor}
      aoMudar={(s) => aoMudar(mascaraData(s))}
      placeholder="DD/MM/AAAA"
      keyboardType="number-pad"
      maxLength={10}
      erro={erro}
      ajuda={ajuda}
      testID={testID}
    />
  );
}
