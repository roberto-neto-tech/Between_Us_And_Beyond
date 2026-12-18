// Nós → Contagens → editor (nova, ou ?id= para editar): qualquer um dos dois edita; só quem criou apaga.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api, traduzirErro, type Contagem } from '../../../../src/api';
import { EditorContagem } from '../../../../src/ecras/EditorContagem';
import { SemEditor } from '../../../../src/ecras/EditorObjetivo';
import { useEspaco } from '../../../../src/estado/espaco';
import { useSessao } from '../../../../src/estado/sessao';
import { useLista } from '../../../../src/objetivos/useLista';
import { formContagemVazia, formDeContagem } from '../../../../src/objetivos/validar';
import { t } from '../../../../src/textos';

const pedir = () => api.contagens();

export default function EditarContagemRota() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { userId } = useSessao();
  const { espaco } = useEspaco();
  const { lista, aCarregar, erro } = useLista<Contagem>(pedir);
  const ct = id ? (lista.find((x) => x.id === id) ?? null) : null;
  const fechar = () => (router.canGoBack() ? router.back() : router.replace('/nos/contagens'));

  // Espaço só para leitura, ainda a carregar, ou uma contagem que já não existe: não há editor.
  if (espaco?.fechado) return <SemEditor texto={t('erro_espaco_fechado')} aCarregar={false} aoFechar={fechar} />;
  if (id && !ct) return <SemEditor texto={erro ?? t('contagens_nao_existe')} aCarregar={aCarregar} aoFechar={fechar} />;

  return (
    <EditorContagem
      key={ct?.id ?? 'nova'}
      editar={!!ct}
      inicial={ct ? formDeContagem(ct) : formContagemVazia()}
      podeApagar={!!ct && ct.autorId === userId}
      aoGuardar={async (dados) => {
        await api.guardarContagem({ id: ct?.id, ...dados });
        fechar();
      }}
      aoApagar={async () => {
        if (!ct) return;
        await api.apagarContagem(ct.id);
        fechar();
      }}
      erroDe={traduzirErro}
      aoFechar={fechar}
    />
  );
}
