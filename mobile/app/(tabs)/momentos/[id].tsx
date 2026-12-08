// Detalhe de um momento: liga o useMomentos ao ecrã (src/ecras/Momento.tsx).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { traduzirErro } from '../../../src/api';
import { Momento } from '../../../src/ecras/Momento';
import { useEspaco } from '../../../src/estado/espaco';
import { useSessao } from '../../../src/estado/sessao';
import { fonteDoCaminho } from '../../../src/momentos/fontes';
import { useMomentos } from '../../../src/momentos/useMomentos';

export default function MomentoRota() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { userId } = useSessao();
  const { espaco, eu, par } = useEspaco();
  const { momentos, urls, primeiraCarga, pedirUrls, apagar } = useMomentos();
  const m = momentos.find((x) => x.id === id) ?? null;

  useEffect(() => {
    if (m) pedirUrls(m.fotos);
  }, [m, pedirUrls]);

  const meu = !!m && m.autorId === userId;
  const autor = meu ? { nome: eu?.nome ?? '', quem: 'eu' as const } : { nome: m && par?.userId === m.autorId ? par.nome : '', quem: 'par' as const };
  const fontes = useMemo(() => (m ? m.fotos.map((c) => fonteDoCaminho(urls, c)) : []), [m, urls]);

  const voltar = () => (router.canGoBack() ? router.back() : router.replace('/momentos'));
  return (
    <Momento
      momento={m}
      aCarregar={primeiraCarga}
      podeMexer={meu && !(espaco?.fechado ?? false)}
      autor={autor}
      fontes={fontes}
      aoVoltar={voltar}
      aoEditar={() => router.push({ pathname: '/momentos/editar', params: { id } })}
      aoApagar={async () => {
        await apagar(id);
        voltar();
      }}
      erroDe={traduzirErro}
    />
  );
}
