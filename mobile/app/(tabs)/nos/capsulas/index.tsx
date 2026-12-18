// Nós → Cápsulas do tempo: liga a lista da api ao ecrã (src/ecras/Capsulas.tsx).
// É também aqui que chegam os toques nos avisos das cápsulas (src/lib/avisos.ts).
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Share } from 'react-native';
import { api, type Capsula } from '../../../../src/api';
import { Capsulas } from '../../../../src/ecras/Capsulas';
import { useEspaco } from '../../../../src/estado/espaco';
import { useSessao } from '../../../../src/estado/sessao';
import { hojeLocal } from '../../../../src/lib/datas';
import { useLista } from '../../../../src/objetivos/useLista';
import { t } from '../../../../src/textos';

const pedir = () => api.capsulas();

export default function CapsulasRota() {
  const router = useRouter();
  const { userId } = useSessao();
  const { espaco, eu, par } = useEspaco();
  const { lista, aCarregar, erro, recarregar } = useLista<Capsula>(pedir);
  const codigo = espaco?.codigo ?? null;
  const aoEnviarCodigo = useCallback(() => {
    if (codigo) void Share.share({ message: t('espaco_partilha', { codigo }) }).catch(() => {});
  }, [codigo]);
  return (
    <Capsulas
      capsulas={lista}
      euId={userId}
      nomeDe={(id) => (id && id === par?.userId ? par.nome : id && id === eu?.userId ? eu.nome : null)}
      par={par}
      codigo={codigo}
      hoje={hojeLocal()}
      fechado={espaco?.fechado ?? false}
      aCarregar={aCarregar}
      erro={erro}
      aoRecarregar={() => void recarregar()}
      aoEscrever={() => router.push('/nos/capsulas/escrever')}
      aoVer={(id) => router.push(`/nos/capsulas/${encodeURIComponent(id)}`)}
      aoEnviarCodigo={aoEnviarCodigo}
      aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/nos'))}
    />
  );
}
