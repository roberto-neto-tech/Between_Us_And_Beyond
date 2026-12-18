import { mascaraHora } from '../lib/datas';
import { Campo } from './Campo';

type Props = {
  rotulo: string;
  /** Texto do campo, HH:MM (ler com `lerHora`). */
  valor: string;
  aoMudar: (texto: string) => void;
  erro?: string | null;
  ajuda?: string | null;
  testID?: string;
};

/** Campo de hora escrito à mão (HH:MM): teclado numérico e os dois pontos postos sozinhos. */
export function CampoHora({ rotulo, valor, aoMudar, erro, ajuda, testID }: Props) {
  return (
    <Campo
      rotulo={rotulo}
      valor={valor}
      aoMudar={(s) => aoMudar(mascaraHora(s))}
      placeholder="21:00"
      keyboardType="number-pad"
      maxLength={5}
      erro={erro}
      ajuda={ajuda}
      testID={testID}
    />
  );
}
