// Nós → Perguntas → uma pergunta: liga o usePerguntas ao ecrã (src/ecras/Pergunta.tsx).
// É também aqui que chegam os toques nos avisos (`/nos/perguntas/{id}`, src/lib/avisos.ts).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { traduzirErro } from '../../../../src/api';
import { Pergunta } from '../../../../src/ecras/Pergunta';
import { nomeDaLista } from '../../../../src/ecras/Perguntas';
import { useEspaco } from '../../../../src/estado/espaco';
import { hojeLocal } from '../../../../src/lib/datas';
import { visivelHoje } from '../../../../src/perguntas/estado';
import { usePerguntas } from '../../../../src/perguntas/usePerguntas';
import { t } from '../../../../src/textos';

export default function PerguntaRota() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { espaco, eu, par } = useEspaco();
  const { perguntas, respostas, aCarregar, erro, recarregar, responder } = usePerguntas();
  const hoje = hojeLocal();
  const noCatalogo = perguntas.find((x) => x.id === id) ?? null;
  // Do catálogo, só o que já se vê hoje neste telemóvel (a de amanhã ainda não abre).
  const doCatalogo = noCatalogo && visivelHoje(noCatalogo, hoje) ? noCatalogo : null;
  const resposta = respostas.get(id);
  // Fora do catálogo (foi retirada), ainda se lê pelo que ficou respondido no espaço. Nunca por aqui
  // uma pergunta que existe mas ainda não se vê hoje: a de amanhã a que o par, noutro fuso, já respondeu.
  const retirada = resposta && (!noCatalogo || !resposta.ativa) ? resposta : null;
  const fonte = doCatalogo
    ? { texto: doCatalogo.texto, baralho: doCatalogo.baralho, deHoje: doCatalogo.publicarEm === hoje, ativa: true }
    : retirada
      ? { texto: retirada.pergunta, baralho: retirada.baralho, deHoje: false, ativa: retirada.ativa }
      : null;
  // Sem pergunta para mostrar, também não passa nada das respostas.
  const r = fonte ? resposta : undefined;
  const fechado = espaco?.fechado ?? false;
  return (
    <Pergunta
      pergunta={fonte ? { texto: fonte.texto, origem: fonte.deHoje ? t('perguntas_hoje') : nomeDaLista(fonte.baralho) } : null}
      minha={r?.minha ?? null}
      parRespondeu={r?.parRespondeu ?? false}
      parResposta={r?.parResposta ?? null}
      eu={eu ?? { nome: '' }}
      par={par}
      podeResponder={!!fonte && fonte.ativa && !fechado}
      retirada={!!fonte && !fonte.ativa}
      aCarregar={aCarregar}
      erro={erro}
      aoRecarregar={() => void recarregar()}
      aoGuardar={(texto) => responder(id, texto)}
      erroDe={traduzirErro}
      aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/nos/perguntas'))}
    />
  );
}
