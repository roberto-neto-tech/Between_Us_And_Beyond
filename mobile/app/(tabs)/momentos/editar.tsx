// Editor de momentos (novo, ou ?id= para editar um meu): ImagePicker → prepararFoto/enviarTodas → guardarMomento.
// Um momento novo pode vir com ?titulo=&categoria= já preenchidos (de um objetivo cumprido); a data é sempre hoje.
import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { EditorMomento } from '../../../src/ecras/EditorMomento';
import { Momento } from '../../../src/ecras/Momento';
import { useEspaco } from '../../../src/estado/espaco';
import { useSessao } from '../../../src/estado/sessao';
import { hojeLocal } from '../../../src/lib/datas';
import { escolherFotos } from '../../../src/momentos/escolherFotos';
import { fonteDaFoto } from '../../../src/momentos/fontes';
import type { FotoEditor } from '../../../src/momentos/tipos';
import { categoriasSugeridas } from '../../../src/momentos/categorias';
import { erroAoGuardar, useMomentos } from '../../../src/momentos/useMomentos';
import { formDe, formVazio } from '../../../src/momentos/validar';
import { SUGESTOES_CATEGORIA, t } from '../../../src/textos';

export default function EditarMomentoRota() {
  const p = useLocalSearchParams<{ id?: string; titulo?: string | string[]; categoria?: string | string[] }>();
  const { id } = p;
  // Um parâmetro repetido no endereço chega como lista: vale o primeiro.
  const titulo = Array.isArray(p.titulo) ? p.titulo[0] : p.titulo;
  const categoria = Array.isArray(p.categoria) ? p.categoria[0] : p.categoria;
  const router = useRouter();
  const { userId } = useSessao();
  const { espaco } = useEspaco();
  const { momentos, urls, primeiraCarga, guardar } = useMomentos();
  const m = id ? (momentos.find((x) => x.id === id) ?? null) : null;
  const fonteDe = useCallback((f: FotoEditor) => fonteDaFoto(urls, f), [urls]);
  const fechar = () => (router.canGoBack() ? router.back() : router.replace('/momentos'));

  // Com alterações por guardar, sair (botão ou gesto/voltar do Android) fica travado e pergunta
  // numa folha. `repeat` continua a saída que foi travada.
  const [alterado, setAlterado] = useState(false);
  const [saida, setSaida] = useState<{ repeat: () => void } | null>(null);
  const [aSair, setASair] = useState(false);
  const libertar = usePreventRemove(alterado && !aSair, ({ repeat }) => setSaida({ repeat }));
  /** Deixa sair já (sem esperar que o estado novo chegue ao usePreventRemove). */
  const semTravar = () => {
    libertar();
    setASair(true);
  };

  // Sem momento (ou ainda a carregar), de outra pessoa, ou espaço só para leitura: não há editor.
  const semEditor = id
    ? !m
      ? null
      : m.autorId !== userId
        ? t('momentos_so_quem_guardou')
        : espaco?.fechado
          ? t('erro_espaco_fechado')
          : false
    : espaco?.fechado
      ? t('erro_espaco_fechado')
      : false;
  if (semEditor !== false) {
    return (
      <Momento
        momento={null}
        aCarregar={!m && primeiraCarga}
        semMomento={semEditor ?? undefined}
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
      categorias={categoriasSugeridas(momentos, SUGESTOES_CATEGORIA)}
      inicial={m ? formDe(m) : formVazio(hojeLocal(), { titulo, categoria })}
      fonteDe={fonteDe}
      aoEscolherFotos={escolherFotos}
      aoGuardar={async (dados, fotos, aoProgresso) => {
        const gravado = await guardar({ id: m?.id, ...dados, fotos }, aoProgresso);
        semTravar();
        // Novo: abre-o (voltar leva à lista). A editar: volta ao detalhe.
        if (m) fechar();
        else
          router.replace({
            pathname: '/momentos/[id]',
            params: { id: gravado.id },
          });
      }}
      erroDe={erroAoGuardar}
      aoFechar={fechar}
      aoMudarAlterado={setAlterado}
      confirmarSaida={!!saida}
      aoContinuar={() => setSaida(null)}
      aoSair={() => {
        const continuar = saida?.repeat;
        setSaida(null);
        semTravar();
        continuar?.();
      }}
    />
  );
}
