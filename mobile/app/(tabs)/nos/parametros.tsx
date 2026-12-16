// Parâmetros: um grupo por área, guardados neste telemóvel (ParametrosProvider, sem rede).
import { useRouter } from 'expo-router';
import { Parametros } from '../../../src/ecras/Parametros';
import { useParametros } from '../../../src/estado/parametros';

export default function ParametrosRota() {
  const router = useRouter();
  const { parametros, mudar } = useParametros();
  return (
    <Parametros
      parametros={parametros}
      aoMudar={mudar}
      aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/nos/definicoes'))}
    />
  );
}
