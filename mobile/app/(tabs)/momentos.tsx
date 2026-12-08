// Provisório: os momentos chegam na Task 12.
import { Provisorio } from '../../src/ecras/Provisorio';
import { useEspaco } from '../../src/estado/espaco';
import { t } from '../../src/textos';

export default function Momentos() {
  const { espaco } = useEspaco();
  return <Provisorio nome={espaco?.nome ?? t('nomeApp')} titulo={t('momentos_titulo')} />;
}
