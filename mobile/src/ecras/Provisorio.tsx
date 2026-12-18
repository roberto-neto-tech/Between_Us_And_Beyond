// Ecrã provisório dos separadores (Diário: Task 11; Momentos: Task 12; Nós: Task 13).
import { Cabecalho, Ecra, Titulo } from '../ui';

export function Provisorio({ nome, titulo }: { nome: string; titulo: string }) {
  return (
    <Ecra>
      <Cabecalho nome={nome} />
      <Titulo titulo={titulo} />
    </Ecra>
  );
}
