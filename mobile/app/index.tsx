import { traduzirErro } from '../src/api';
import { ErroGeral, Heroi } from '../src/ecras/comum';
import { useEspaco } from '../src/estado/espaco';
import { t } from '../src/textos';
import { useTema } from '../src/tema';
import { Botao, Ecra } from '../src/ui';

// Início: o _layout redireciona para o passo certo. Só se vê se falhar a carregar a conta.
export default function Inicio() {
  const { erro, recarregar, carregando } = useEspaco();
  const { d } = useTema();
  if (!erro) return <Ecra>{null}</Ecra>;
  return (
    <Ecra centrar espaco={d.esp.xxl}>
      <Heroi titulo={t('nomeApp')} subtitulo={t('entrar_subtitulo')} />
      <ErroGeral texto={traduzirErro(erro)} />
      <Botao titulo={t('tentarOutraVez')} aoPremir={() => void recarregar()} aCarregar={carregando} />
    </Ecra>
  );
}
