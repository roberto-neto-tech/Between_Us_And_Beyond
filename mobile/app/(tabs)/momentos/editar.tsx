// Editor de momentos (novo, ou ?id= para editar um meu): ImagePicker → prepararFoto/enviarTodas → guardarMomento.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { EditorMomento } from '../../../src/ecras/EditorMomento';
import { Momento } from '../../../src/ecras/Momento';
import { useEspaco } from '../../../src/estado/espaco';
import { useSessao } from '../../../src/estado/sessao';
import { hojeLocal } from '../../../src/lib/datas';
import { escolherFotos } from '../../../src/momentos/escolherFotos';
import { fonteDaFoto } from '../../../src/momentos/fontes';
import type { FotoEditor } from '../../../src/momentos/tipos';
import { erroAoGuardar, useMomentos } from '../../../src/momentos/useMomentos';
import { formDe, formVazio } from '../../../src/momentos/validar';
import { t } from '../../../src/textos';

export default function EditarMomentoRota() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { userId } = useSessao();
  const { espaco } = useEspaco();
  const { momentos, urls, primeiraCarga, guardar } = useMomentos();
  const m = id ? (momentos.find((x) => x.id === id) ?? null) : null;
  const fonteDe = useCallback((f: FotoEditor) => fonteDaFoto(urls, f), [urls]);
  const fechar = () => (router.canGoBack() ? router.back() : router.replace('/momentos'));

  // Só quem o criou o pode editar (a base de dados também o garante).
  if (id && (!m || m.autorId !== userId || espaco?.fechado)) {
    return (
      <Momento
        momento={null}
        aCarregar={!m && primeiraCarga}
        semMomento={m ? t('momentos_so_quem_guardou') : undefined}
        podeMexer={false}
        autor={{ nome: '', quem: 'par' }}
        fontes={[]}
        aoVoltar={fechar}
        aoEditar={fechar}
        aoApagar={async () => {}}
        erroDe={erroAoGuardar}
      />
    );
  }

  return (
    <EditorMomento
      key={m?.id ?? 'novo'}
      editar={!!m}
      inicial={m ? formDe(m) : formVazio(hojeLocal())}
      fonteDe={fonteDe}
      aoEscolherFotos={escolherFotos}
      aoGuardar={async (dados, fotos, aoProgresso) => {
        const gravado = await guardar({ id: m?.id, ...dados, fotos }, aoProgresso);
        // Novo: abre-o (voltar leva à lista). A editar: volta ao detalhe.
        if (m) fechar();
        else router.replace({ pathname: '/momentos/[id]', params: { id: gravado.id } });
      }}
      erroDe={erroAoGuardar}
      aoFechar={fechar}
    />
  );
}
