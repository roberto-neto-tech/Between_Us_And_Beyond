// Nome e ícone do espaço: envia a foto nova (512 px), grava com atualizarEspaco e volta a Nós.
import { useRouter } from 'expo-router';
import { api, traduzirErro } from '../../../src/api';
import { NomeEspaco } from '../../../src/ecras/NomeEspaco';
import { useEspaco } from '../../../src/estado/espaco';
import { escolherFotoIcone } from '../../../src/nos/escolherFoto';
import { useFotoIcone } from '../../../src/nos/IconeEspaco';

const VAZIO = { nome: null, iconeEmoji: null, iconeCor: null, iconeFoto: null };

export default function NomeRota() {
  const router = useRouter();
  const { espaco, recarregar } = useEspaco();
  const fonteFotoAtual = useFotoIcone(espaco?.iconeFoto);
  const voltar = () => (router.canGoBack() ? router.back() : router.replace('/nos'));

  return (
    <NomeEspaco
      inicial={espaco ?? VAZIO}
      fonteFotoAtual={fonteFotoAtual}
      aoEscolherFoto={escolherFotoIcone}
      aoGuardar={async ({ nome, iconeEmoji, iconeCor, foto }) => {
        const anterior = espaco?.iconeFoto ?? null;
        const nova = foto.tipo === 'nova' ? await api.enviarIconeEspaco(foto.uri, foto.largura) : null;
        const iconeFoto = foto.tipo === 'nova' ? nova : foto.tipo === 'manter' ? anterior : null;
        try {
          await api.atualizarEspaco({ nome, iconeEmoji, iconeCor, iconeFoto });
        } catch (e) {
          // Nada ficou gravado: a foto acabada de enviar ficaria sem dono.
          if (nova) await api.apagarFotos([nova]).catch(() => {});
          throw e;
        }
        // A foto antiga deixou de se usar (só se apaga se for minha; a do par fica, sem erro).
        if (anterior && anterior !== iconeFoto) void api.apagarFotos([anterior]).catch(() => {});
        await recarregar();
        voltar();
      }}
      erroDe={traduzirErro}
      aoVoltar={voltar}
    />
  );
}
