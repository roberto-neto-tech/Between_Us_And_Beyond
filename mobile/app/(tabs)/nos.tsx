// Provisório: o ecrã Nós chega na Task 13.
import { Provisorio } from '../../src/ecras/Provisorio';
import { useEspaco } from '../../src/estado/espaco';
import { t } from '../../src/textos';

export default function Nos() {
  const { espaco } = useEspaco();
  return <Provisorio nome={espaco?.nome ?? t('nomeApp')} titulo={t('nos_titulo')} />;
}
