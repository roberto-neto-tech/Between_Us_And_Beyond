// Nós → Cápsulas → escrever (nova, ou ?id= para editar uma minha que ainda não está pronta a abrir).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api, traduzirErro, type Capsula } from '../../../../src/api';
import { EditorCapsula, formCapsulaVazia, formDeCapsula } from '../../../../src/ecras/EditorCapsula';
import { SemEditor } from '../../../../src/ecras/EditorObjetivo';
import { useEspaco } from '../../../../src/estado/espaco';
import { useSessao } from '../../../../src/estado/sessao';
import { hojeLocal } from '../../../../src/lib/datas';
import { useLista } from '../../../../src/objetivos/useLista';
import { t } from '../../../../src/textos';

const pedir = () => api.capsulas();

export default function EscreverCapsulaRota() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { userId } = useSessao();
  const { espaco, par } = useEspaco();
  const { lista, aCarregar, erro } = useLista<Capsula>(pedir);
  const k = id ? (lista.find((x) => x.id === id) ?? null) : null;
  const fechar = () => (router.canGoBack() ? router.back() : router.replace('/nos/capsulas'));

  // Espaço só para leitura, sem par a quem escrever, ainda a carregar, uma cápsula que já não existe
  // ou que já não se muda: não há editor.
  if (espaco?.fechado) return <SemEditor texto={t('erro_espaco_fechado')} aCarregar={false} aoFechar={fechar} />;
  if (!id && !par) return <SemEditor texto={t('erro_sem_par')} aCarregar={false} aoFechar={fechar} />;
  if (id && !k) return <SemEditor texto={erro ?? t('capsulas_nao_existe')} aCarregar={aCarregar} aoFechar={fechar} />;
  if (k && !(k.autorId === userId && k.editavel)) return <SemEditor texto={t('erro_capsula_bloqueada')} aCarregar={false} aoFechar={fechar} />;

  return (
    <EditorCapsula
      key={k?.id ?? 'nova'}
      editar={!!k}
      inicial={k ? formDeCapsula(k) : formCapsulaVazia()}
      hoje={hojeLocal()}
      dataGuardada={k?.abreEm ?? null}
      par={par}
      podeApagar={!!k && k.abertaEm === null}
      aoGuardar={async (dados) => {
        if (k) await api.editarCapsula(k.id, dados);
        else await api.escreverCapsula(dados);
        fechar();
      }}
      aoApagar={async () => {
        if (!k) return;
        await api.apagarCapsula(k.id);
        // dismissTo e não back(): por baixo do editor está o ecrã desta cápsula, que já não existe; volta-se à lista.
        router.dismissTo('/nos/capsulas');
      }}
      erroDe={traduzirErro}
      aoFechar={fechar}
    />
  );
}
