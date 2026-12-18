import { t } from '../textos';
import { Botao, Folha } from '../ui';

type Props = { visivel: boolean; aoSim: () => void; aoAgoraNao: () => void };

/** Pedido de avisos, depois da primeira particularidade gravada (nunca no arranque). */
export function FolhaAvisos({ visivel, aoSim, aoAgoraNao }: Props) {
  return (
    <Folha visivel={visivel} icone="sino" titulo={t('avisos_pergunta')} texto={t('avisos_explicacao')} aoFechar={aoAgoraNao} testID="folha-avisos">
      <Botao titulo={t('avisos_sim')} aoPremir={aoSim} testID="avisos-sim" />
      <Botao titulo={t('avisos_agora_nao')} variante="neutro" aoPremir={aoAgoraNao} testID="avisos-agora-nao" />
    </Folha>
  );
}
