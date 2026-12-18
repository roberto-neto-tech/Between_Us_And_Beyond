// Nós → Cápsulas → uma cápsula: liga a api ao ecrã (src/ecras/Capsula.tsx). A carta de uma cápsula
// acabada de abrir fica no estado do ecrã; daqui não se guarda nada.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api, traduzirErro, type Capsula as TipoCapsula } from '../../../../src/api';
import { Capsula } from '../../../../src/ecras/Capsula';
import { useEspaco } from '../../../../src/estado/espaco';
import { useSessao } from '../../../../src/estado/sessao';
import { hojeLocal } from '../../../../src/lib/datas';
import { useLista } from '../../../../src/objetivos/useLista';

const pedir = () => api.capsulas();

export default function CapsulaRota() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { userId } = useSessao();
  const { espaco, eu, par } = useEspaco();
  const { lista, aCarregar, erro, recarregar } = useLista<TipoCapsula>(pedir);
  const capsula = lista.find((x) => x.id === id) ?? null;
  const voltar = () => (router.canGoBack() ? router.back() : router.replace('/nos/capsulas'));
  return (
    <Capsula
      key={id}
      capsula={capsula}
      euId={userId}
      nomeDe={(u) => (u && u === par?.userId ? par.nome : u && u === eu?.userId ? eu.nome : null)}
      hoje={hojeLocal()}
      fechado={espaco?.fechado ?? false}
      aCarregar={aCarregar}
      erro={erro}
      aoRecarregar={() => void recarregar()}
      aoAbrir={() => api.abrirCapsula(id)}
      aoEditar={() => router.push({ pathname: '/nos/capsulas/escrever', params: { id } })}
      aoApagar={async () => {
        await api.apagarCapsula(id);
        voltar();
      }}
      erroDe={traduzirErro}
      aoVoltar={voltar}
    />
  );
}
