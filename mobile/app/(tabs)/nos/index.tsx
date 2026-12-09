// Nós: liga o ecrã (src/ecras/Nos.tsx) ao espaço, ao tema deste telemóvel e à api.
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Share } from 'react-native';
import { api, traduzirErro } from '../../../src/api';
import { Nos } from '../../../src/ecras/Nos';
import { useEspaco } from '../../../src/estado/espaco';
import { hojeLocal } from '../../../src/lib/datas';
import { nomeDoEspaco } from '../../../src/lib/espaco';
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
    />
  );
}
