// Nós → Contagens: liga a lista da api ao ecrã (src/ecras/Contagens.tsx).
import { useRouter } from 'expo-router';
import { api, traduzirErro, type Contagem } from '../../../../src/api';
import { Contagens } from '../../../../src/ecras/Contagens';
import { useEspaco } from '../../../../src/estado/espaco';
import { useSessao } from '../../../../src/estado/sessao';
import { hojeLocal } from '../../../../src/lib/datas';
import { useLista } from '../../../../src/objetivos/useLista';

const pedir = () => api.contagens();

export default function ContagensRota() {
  const router = useRouter();
  const { userId } = useSessao();
  const { espaco } = useEspaco();
  const { lista, setLista, aCarregar, erro, recarregar } = useLista<Contagem>(pedir);
  return (
    <Contagens
      contagens={lista}
      inicioRelacao={espaco?.inicioRelacao ?? null}
      hoje={hojeLocal()}
      euId={userId}
      fechado={espaco?.fechado ?? false}
      aCarregar={aCarregar}
      erro={erro}
      aoRecarregar={() => void recarregar()}
      aoNova={() => router.push('/nos/contagens/editar')}
      aoEditar={(id) => router.push({ pathname: '/nos/contagens/editar', params: { id } })}
      aoApagar={async (id) => {
        await api.apagarContagem(id);
        setLista((a) => a.filter((x) => x.id !== id));
      }}
      erroDe={traduzirErro}
      aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/nos'))}
    />
  );
}
