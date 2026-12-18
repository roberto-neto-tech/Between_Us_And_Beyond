// Nós → Perguntas → um baralho (ou "respondidas"): liga o usePerguntas ao ecrã (src/ecras/Baralho.tsx).
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { traduzirErro } from '../../../../../src/api';
import { Baralho } from '../../../../../src/ecras/Baralho';
import { useEspaco } from '../../../../../src/estado/espaco';
import { useSessao } from '../../../../../src/estado/sessao';
import { hojeLocal } from '../../../../../src/lib/datas';
import { eListaPerguntas } from '../../../../../src/perguntas/estado';
import { usePerguntas } from '../../../../../src/perguntas/usePerguntas';

export default function BaralhoRota() {
  const { baralho } = useLocalSearchParams<{ baralho: string }>();
  const router = useRouter();
  const { userId } = useSessao();
  const { espaco, eu, par } = useEspaco();
  const { perguntas, respostas, aCarregar, erro, recarregar, criar, apagar } = usePerguntas();
  if (!eListaPerguntas(baralho)) return <Redirect href="/nos/perguntas" />;
  return (
    <Baralho
      lista={baralho}
      perguntas={perguntas}
      respostas={respostas}
      hoje={hojeLocal()}
      eu={{ nome: eu?.nome ?? '', userId }}
      par={par}
      fechado={espaco?.fechado ?? false}
      aCarregar={aCarregar}
      erro={erro}
      aoRecarregar={() => void recarregar()}
      aoAbrir={(id) => router.push(`/nos/perguntas/${encodeURIComponent(id)}`)}
      aoCriar={criar}
      aoApagar={apagar}
      erroDe={traduzirErro}
      aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/nos/perguntas'))}
    />
  );
}
