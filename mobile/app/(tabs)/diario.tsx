// Provisório: o diário a sério chega na Task 11.
import { Provisorio } from '../../src/ecras/Provisorio';
import { useEspaco } from '../../src/estado/espaco';
import { t } from '../../src/textos';

export default function Diario() {
  const { espaco } = useEspaco();
  return <Provisorio nome={espaco?.nome ?? t('nomeApp')} titulo={t('diario_titulo')} />;
}
