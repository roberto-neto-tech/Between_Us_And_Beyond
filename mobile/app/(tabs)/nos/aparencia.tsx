// Aparência: modo e tema deste telemóvel (o ecrã fala direto com o TemaProvider).
import { useRouter } from 'expo-router';
import { Aparencia } from '../../../src/ecras/Aparencia';

export default function AparenciaRota() {
  const router = useRouter();
  return (
    <Aparencia
      aoCriar={() => router.push('/nos/tema')}
      aoEditar={(id) => router.push({ pathname: '/nos/tema', params: { id } })}
      aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/nos/definicoes'))}
    />
  );
}
