// Momentos: lista → detalhe → editor, numa pilha dentro do separador, com o estado partilhado.
import { Stack } from 'expo-router';
import { useEspaco } from '../../../src/estado/espaco';
import { MomentosProvider } from '../../../src/momentos/useMomentos';
import { useTema } from '../../../src/tema';

export default function LayoutMomentos() {
  const { c } = useTema();
  const { espaco } = useEspaco();
  return (
    <MomentosProvider espacoId={espaco?.id}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.fundo } }} />
    </MomentosProvider>
  );
}
