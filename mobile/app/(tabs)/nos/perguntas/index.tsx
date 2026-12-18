// Nós → Perguntas às cegas: liga o usePerguntas ao ecrã (src/ecras/Perguntas.tsx).
import { useRouter } from 'expo-router';
import { Perguntas } from '../../../../src/ecras/Perguntas';
import { useEspaco } from '../../../../src/estado/espaco';
import { hojeLocal } from '../../../../src/lib/datas';
import { usePerguntas } from '../../../../src/perguntas/usePerguntas';

export default function PerguntasRota() {
  const router = useRouter();
  const { espaco, par } = useEspaco();
  const { perguntas, respostas, aCarregar, erro, recarregar } = usePerguntas();
  return (
    <Perguntas
      perguntas={perguntas}
      respostas={respostas}
      // A data do telemóvel: a pergunta de amanhã, que o servidor já manda, ainda não se vê.
      hoje={hojeLocal()}
      par={par}
      fechado={espaco?.fechado ?? false}
      aCarregar={aCarregar}
      erro={erro}
      aoRecarregar={() => void recarregar()}
      aoAbrirPergunta={(id) => router.push(`/nos/perguntas/${encodeURIComponent(id)}`)}
      aoAbrirBaralho={(lista) => router.push(`/nos/perguntas/baralho/${lista}`)}
      aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/nos'))}
    />
  );
}
