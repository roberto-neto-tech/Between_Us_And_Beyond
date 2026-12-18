// Nós → Objetivos: liga a lista da api ao ecrã (src/ecras/Objetivos.tsx).
import { useRouter } from 'expo-router';
import { api, traduzirErro, type Objetivo } from '../../../../src/api';
import { Objetivos } from '../../../../src/ecras/Objetivos';
import { useEspaco } from '../../../../src/estado/espaco';
import { hojeLocal } from '../../../../src/lib/datas';
import { categoriaDoMomento } from '../../../../src/objetivos/contagens';
import { useLista } from '../../../../src/objetivos/useLista';

const pedir = () => api.objetivos();

export default function ObjetivosRota() {
  const router = useRouter();
  const { espaco, eu, par } = useEspaco();
  const { lista, setLista, aCarregar, erro, recarregar } = useLista<Objetivo>(pedir);
  return (
    <Objetivos
      objetivos={lista}
      hoje={hojeLocal()}
      nomeDe={(id) => (id === null ? null : id === eu?.userId ? eu.nome : id === par?.userId ? par.nome : null)}
      fechado={espaco?.fechado ?? false}
      aCarregar={aCarregar}
      erro={erro}
      aoRecarregar={() => void recarregar()}
      aoNovo={() => router.push('/nos/objetivos/editar')}
      aoEditar={(id) => router.push({ pathname: '/nos/objetivos/editar', params: { id } })}
      aoMarcar={async (o, cumprido) => {
        // Só se marca o que está por cumprir (e só se desmarca o que está cumprido): quem cumpriu
        // fica escrito na passagem.
        if ((o.cumpridoEm !== null) === cumprido) return;
        const novo = await api.marcarObjetivo(o.id, cumprido);
        setLista((a) => a.map((x) => (x.id === novo.id ? novo : x)));
      }}
      aoGuardarMomento={(o) => router.push({ pathname: '/momentos/editar', params: { titulo: o.titulo, categoria: categoriaDoMomento(o.categoria) } })}
      erroDe={traduzirErro}
      aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/nos'))}
    />
  );
}
