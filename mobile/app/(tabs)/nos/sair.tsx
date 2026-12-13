// Sair do espaço (?modo=sair) ou apagar a conta (?modo=apagar): a cópia, a confirmação e o passo final.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api, ErroApp, traduzirErro } from '../../../src/api';
import { Sair } from '../../../src/ecras/Sair';
import { useEspaco } from '../../../src/estado/espaco';
import { descarregarFoto, guardarEPartilhar, nomeDaCopia, prepararCopia } from '../../../src/lib/copia';
import { hojeLocal } from '../../../src/lib/datas';
import { oA } from '../../../src/lib/genero';
import { t } from '../../../src/textos';

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function SairRota() {
  const { modo } = useLocalSearchParams<{ modo?: string }>();
  const router = useRouter();
  const { espaco, eu, par, recarregar } = useEspaco();
  const apagar = modo === 'apagar';
  // A foto do ícone do espaço só vai na cópia se fui eu que a pus (caminho {espaco}/{autor}/…).
  const icone = espaco?.iconeFoto && eu && espaco.iconeFoto.split('/')[1] === eu.userId ? [espaco.iconeFoto] : [];

  return (
    <Sair
      modo={apagar ? 'apagar' : 'sair'}
      par={par ? maiuscula(oA(par.nome, par.tratamento)) : null}
      aoCopia={async () => {
        const zip = await prepararCopia({
          exportar: () => api.exportarMeusDados(),
          urls: (caminhos) => api.urlsFotos(caminhos),
          descarregar: descarregarFoto,
          outras: icone,
        });
        await guardarEPartilhar(zip, nomeDaCopia(hojeLocal()));
      }}
      aoConfirmar={async () => {
        if (apagar) {
          await api.apagarConta();
          // A conta já não existe: terminar a sessão leva ao ecrã de entrar, mesmo que o servidor já não responda por ela.
          await api.terminarSessao().catch(() => {});
          return;
        }
        try {
          await api.sairDoEspaco();
        } catch (e) {
          // Já tinha saído (ex.: noutro telemóvel): segue para escolher um espaço.
          if (!(e instanceof ErroApp && e.codigo === 'sem_espaco')) throw e;
        }
        await recarregar();
      }}
      // Sair é tudo ou nada no servidor; ao apagar a conta, só se promete o que se sabe.
      erroDe={(e) => (apagar ? traduzirErro(e) : `${traduzirErro(e)} ${t('sair_nada_apagado')}`)}
      aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/nos/definicoes'))}
    />
  );
}
