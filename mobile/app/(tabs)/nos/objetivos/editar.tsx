// Nós → Objetivos → editor (novo, ou ?id= para editar): qualquer um dos dois edita; só quem criou apaga.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api, traduzirErro, type Objetivo } from '../../../../src/api';
import { EditorObjetivo, SemEditor } from '../../../../src/ecras/EditorObjetivo';
import { useEspaco } from '../../../../src/estado/espaco';
import { useSessao } from '../../../../src/estado/sessao';
import { useLista } from '../../../../src/objetivos/useLista';
import { formDeObjetivo, formObjetivoVazio } from '../../../../src/objetivos/validar';
import { t } from '../../../../src/textos';

const pedir = () => api.objetivos();

export default function EditarObjetivoRota() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { userId } = useSessao();
  const { espaco } = useEspaco();
  const { lista, aCarregar, erro } = useLista<Objetivo>(pedir);
  const o = id ? (lista.find((x) => x.id === id) ?? null) : null;
  const fechar = () => (router.canGoBack() ? router.back() : router.replace('/nos/objetivos'));

  // Espaço só para leitura, ainda a carregar, ou um objetivo que já não existe: não há editor.
  if (espaco?.fechado) return <SemEditor texto={t('erro_espaco_fechado')} aCarregar={false} aoFechar={fechar} />;
  if (id && !o) return <SemEditor texto={erro ?? t('objetivos_nao_existe')} aCarregar={aCarregar} aoFechar={fechar} />;

  return (
    <EditorObjetivo
      key={o?.id ?? 'novo'}
      editar={!!o}
      inicial={o ? formDeObjetivo(o) : formObjetivoVazio()}
      podeApagar={!!o && o.autorId === userId}
      aoGuardar={async (dados) => {
        // Sempre o formulário todo: nota e data alvo vazias apagam as que lá estavam.
        await api.guardarObjetivo({ id: o?.id, ...dados });
        fechar();
      }}
      aoApagar={async () => {
        if (!o) return;
        await api.apagarObjetivo(o.id);
        fechar();
      }}
      erroDe={traduzirErro}
      aoFechar={fechar}
    />
  );
}
