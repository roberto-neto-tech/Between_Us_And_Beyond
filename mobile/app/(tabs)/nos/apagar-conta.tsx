// Provisório: o passo a sério chega na Task 14.
import { useRouter } from 'expo-router';
import { EmBreve } from '../../../src/ecras/EmBreve';
import { t } from '../../../src/textos';

export default function Rota() {
  const router = useRouter();
  return <EmBreve titulo={t('def_apagar_conta')} aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/nos/definicoes'))} />;
}
