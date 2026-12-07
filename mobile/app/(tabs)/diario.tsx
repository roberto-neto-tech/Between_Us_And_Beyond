// Provisório: o diário a sério chega na Task 11 (e os separadores na Task 10).
import { useEspaco } from '../../src/estado/espaco';
import { t } from '../../src/textos';
import { Cabecalho, Ecra, Titulo } from '../../src/ui';

export default function Diario() {
  const { espaco } = useEspaco();
  return (
    <Ecra>
      <Cabecalho nome={espaco?.nome ?? t('nomeApp')} />
      <Titulo titulo={t('diario_titulo')} />
    </Ecra>
  );
}
