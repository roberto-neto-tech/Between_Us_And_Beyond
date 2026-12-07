import { t } from '../textos';
import { useTema } from '../tema';
import { Botao, Ecra } from '../ui';
import { Acoes, ErroGeral, Heroi } from './comum';

export type PropsErroConta = {
  erro: string;
  aTentar?: boolean;
  aTerminar?: boolean;
  aoTentar: () => void;
  aoTerminarSessao: () => void;
};

/** Não foi possível carregar a conta: tentar outra vez ou terminar a sessão. */
export function ErroConta(p: PropsErroConta) {
  const { d } = useTema();
  const ocupado = !!p.aTentar || !!p.aTerminar;
  return (
    <Ecra centrar espaco={d.esp.xxl}>
      <Heroi titulo={t('nomeApp')} subtitulo={t('entrar_subtitulo')} />
      <ErroGeral texto={p.erro} />
      <Acoes>
        <Botao titulo={t('tentarOutraVez')} aoPremir={p.aoTentar} aCarregar={p.aTentar} desativado={ocupado} />
        <Botao titulo={t('terminarSessao')} variante="neutro" aoPremir={p.aoTerminarSessao} aCarregar={p.aTerminar} desativado={ocupado} />
      </Acoes>
    </Ecra>
  );
}
