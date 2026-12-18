// Espaço anterior (só leitura): o mais recente dos espaços arquivados, com o diário e os momentos dele.
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { api, traduzirErro, type Espaco } from '../../../src/api';
import { useDiario } from '../../../src/diario/useDiario';
import { Anterior, type Vista } from '../../../src/ecras/Anterior';
import { useEspaco } from '../../../src/estado/espaco';
import { espacoMaisRecente, nomeDoEspaco } from '../../../src/lib/espaco';
import { fonteDoCaminho } from '../../../src/momentos/fontes';
import { useEstadoMomentos } from '../../../src/momentos/useMomentos';

export default function AnteriorRota() {
  const router = useRouter();
  const { eu } = useEspaco();
  const [anterior, setAnterior] = useState<{ espaco: Espaco | null; erro: string | null } | null>(null);
  const [vista, setVista] = useState<Vista>('diario');

  useEffect(() => {
    let vivo = true;
    api.espacosAnteriores().then(
      (l) => vivo && setAnterior({ espaco: espacoMaisRecente(l), erro: null }),
      (e: unknown) => vivo && setAnterior({ espaco: null, erro: traduzirErro(e) }),
    );
    return () => {
      vivo = false;
    };
  }, []);

  const espaco = anterior?.espaco ?? null;
  return espaco ? (
    <ComEspaco espaco={espaco} eu={eu?.nome ?? ''} vista={vista} aoVista={setVista} aoVoltar={() => voltar(router)} />
  ) : (
    <Anterior
      nome={null}
      vista={vista}
      aoVista={setVista}
      dias={[]}
      momentos={[]}
      hoje=""
      eu={{ nome: eu?.nome ?? '' }}
      fonteDe={() => null}
      aCarregar={anterior === null}
      erro={anterior?.erro ?? null}
      aoVoltar={() => voltar(router)}
    />
  );
}

function voltar(router: ReturnType<typeof useRouter>) {
  if (router.canGoBack()) router.back();
  else router.replace('/nos');
}

/** Só monta o diário e os momentos quando já se sabe qual é o espaço (os hooks pedem logo). */
function ComEspaco({ espaco, eu, vista, aoVista, aoVoltar }: { espaco: Espaco; eu: string; vista: Vista; aoVista: (v: Vista) => void; aoVoltar: () => void }) {
  const diario = useDiario(espaco.id);
  const m = useEstadoMomentos(espaco.id);
  const { urls } = m;
  const fonteDe = useCallback((caminho: string) => fonteDoCaminho(urls, caminho), [urls]);
  return (
    <Anterior
      nome={nomeDoEspaco(espaco)}
      vista={vista}
      aoVista={aoVista}
      dias={diario.dias}
      momentos={m.momentos}
      hoje={diario.hoje}
      eu={{ nome: eu }}
      fonteDe={fonteDe}
      aCarregar={vista === 'diario' ? diario.primeiraCarga : m.primeiraCarga}
      erro={vista === 'diario' ? diario.erro : m.erro}
      aoVoltar={aoVoltar}
    />
  );
}
