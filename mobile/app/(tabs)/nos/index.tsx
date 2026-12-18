// Nós: liga o ecrã (src/ecras/Nos.tsx) ao espaço, ao tema deste telemóvel e à api.
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Share } from 'react-native';
import { api, traduzirErro, type Contagem, type ResumoNos } from '../../../src/api';
import { Nos } from '../../../src/ecras/Nos';
import { useEspaco } from '../../../src/estado/espaco';
import { hojeLocal } from '../../../src/lib/datas';
import { nomeDoEspaco } from '../../../src/lib/espaco';
import { proximaContagemDe } from '../../../src/objetivos/contagens';
import { perguntaDeHoje } from '../../../src/perguntas/estado';
import { IconeDoEspaco } from '../../../src/nos/IconeEspaco';
import { t } from '../../../src/textos';
import { useTema } from '../../../src/tema';

export default function NosRota() {
  const router = useRouter();
  const { espaco, eu, par, recarregar } = useEspaco();
  const { temas, temaId } = useTema();
  const [temAnterior, setTemAnterior] = useState(false);

  useEffect(() => {
    let vivo = true;
    api.espacosAnteriores().then(
      (l) => vivo && setTemAnterior(l.length > 0),
      () => {},
    );
    return () => {
      vivo = false;
    };
  }, []);

  // "Para os dois": os números, a pergunta de hoje e as contagens, pedidos sempre que Nós ganha foco
  // (ao voltar das perguntas ou dos objetivos já vêm atualizados). Se falharem, fica o que havia: o
  // bloco aparece sem números e a próxima contagem só com o aniversário (que vem do espaço).
  const [resumo, setResumo] = useState<ResumoNos | null>(null);
  const [perguntaHoje, setPerguntaHoje] = useState<{ id: string; texto: string } | null>(null);
  const [contagens, setContagens] = useState<Contagem[]>([]);
  useFocusEffect(
    useCallback(() => {
      let vivo = true;
      api.resumoNos().then(
        (r) => vivo && setResumo(r),
        () => {},
      );
      api.perguntas().then(
        (l) => {
          if (!vivo) return;
          // Na data do telemóvel: a de amanhã, que o servidor já manda, ainda não se mostra.
          const q = perguntaDeHoje(l, hojeLocal());
          setPerguntaHoje(q ? { id: q.id, texto: q.texto } : null);
        },
        () => {},
      );
      api.contagens().then(
        (l) => vivo && setContagens(l),
        () => {},
      );
      return () => {
        vivo = false;
      };
    }, []),
  );

  const codigo = espaco?.codigo ?? null;
  const aoEnviarCodigo = useCallback(() => {
    if (codigo) void Share.share({ message: t('espaco_partilha', { codigo }) }).catch(() => {});
  }, [codigo]);

  return (
    <Nos
      nome={nomeDoEspaco(espaco)}
      icone={<IconeDoEspaco tamanho={72} />}
      eu={eu ?? { nome: '' }}
      par={par}
      codigo={codigo}
      inicioRelacao={espaco?.inicioRelacao ?? null}
      hoje={hojeLocal()}
      lembrete={eu?.lembreteAtivo ? eu.lembreteHora : t('nos_desligado')}
      tema={temas.find((x) => x.id === temaId)?.nome ?? ''}
      temAnterior={temAnterior}
      aoNomeIcone={() => router.push('/nos/nome')}
      aoEnviarCodigo={aoEnviarCodigo}
      aoDefinicoes={() => router.push('/nos/definicoes')}
      aoTema={() => router.push('/nos/aparencia')}
      aoAnterior={() => router.push('/nos/anterior')}
      aoSobre={() => router.push('/nos/sobre')}
      aoGuardarInicio={async (dia) => {
        await api.definirInicioRelacao(dia);
        await recarregar();
      }}
      erroDe={traduzirErro}
      resumo={resumo}
      perguntaHoje={perguntaHoje}
      aoPerguntas={() => router.push('/nos/perguntas')}
      aoPerguntaHoje={(id) => router.push(`/nos/perguntas/${encodeURIComponent(id)}`)}
      proximaContagem={proximaContagemDe(contagens, espaco?.inicioRelacao ?? null, hojeLocal())}
      aoContagens={() => router.push('/nos/contagens')}
      aoObjetivos={() => router.push('/nos/objetivos')}
      aoCapsulas={() => router.push('/nos/capsulas')}
    />
  );
}
