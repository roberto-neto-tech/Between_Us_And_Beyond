// Lista dos momentos: liga o useMomentos ao ecrã (src/ecras/Momentos.tsx).
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Momentos } from '../../../src/ecras/Momentos';
import { useEspaco } from '../../../src/estado/espaco';
import { useParametros } from '../../../src/estado/parametros';
import { hojeLocal } from '../../../src/lib/datas';
import { fonteDoCaminho } from '../../../src/momentos/fontes';
import { useMomentos } from '../../../src/momentos/useMomentos';
import { nomeDoEspaco } from '../../../src/lib/espaco';
import { IconeDoEspaco } from '../../../src/nos/IconeEspaco';

export default function MomentosRota() {
  const router = useRouter();
  const { espaco } = useEspaco();
  const { momentos, urls, primeiraCarga, erro, recarregar, pedirUrls } = useMomentos();
  const { parametros } = useParametros();
  // Play/pausa só deste ecrã: ao entrar (e se os Parâmetros mudarem) volta ao que lá está.
  const [slides, setSlides] = useState(parametros.momentosSlides);
  useFocusEffect(
    useCallback(() => {
      setSlides(parametros.momentosSlides);
    }, [parametros.momentosSlides]),
  );

  // Com as fotos a passar, a lista precisa dos URLs de todas as fotos (sem slides, só da 1.ª).
  useEffect(() => {
    if (slides) pedirUrls(momentos.flatMap((m) => m.fotos));
  }, [slides, momentos, pedirUrls]);
  const [aPuxar, setAPuxar] = useState(false);

  // Ao voltar a este ecrã (ex.: de outro separador), procura momentos novos do par, sem roda.
  const primeira = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (primeira.current) {
        primeira.current = false;
        return;
      }
      void recarregar();
    }, [recarregar]),
  );

  const aoRecarregar = useCallback(async () => {
    setAPuxar(true);
    await recarregar();
    setAPuxar(false);
  }, [recarregar]);
  const fonteDe = useCallback((caminho: string) => fonteDoCaminho(urls, caminho), [urls]);
  const aoAbrir = useCallback((id: string) => router.push({ pathname: '/momentos/[id]', params: { id } }), [router]);
  const aoNovo = useCallback(() => router.push('/momentos/editar'), [router]);

  return (
    <Momentos
      nome={nomeDoEspaco(espaco)}
      icone={<IconeDoEspaco tamanho={32} />}
      momentos={momentos}
      hoje={hojeLocal()}
      fonteDe={fonteDe}
      slidesSegundos={parametros.momentosSlidesSegundos}
      slidesLigados={slides}
      aoAlternarSlides={() => setSlides((v) => !v)}
      aoParametros={() => router.push('/nos/parametros')}
      fechado={espaco?.fechado ?? false}
      primeiraCarga={primeiraCarga}
      aRecarregar={aPuxar}
      erro={erro}
      aoNovo={aoNovo}
      aoAbrir={aoAbrir}
      aoRecarregar={() => void aoRecarregar()}
    />
  );
}
