// Lista dos momentos: liga o useMomentos ao ecrã (src/ecras/Momentos.tsx).
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Momentos } from '../../../src/ecras/Momentos';
import { useEspaco } from '../../../src/estado/espaco';
import { hojeLocal } from '../../../src/lib/datas';
import { fonteDoCaminho } from '../../../src/momentos/fontes';
import { useMomentos } from '../../../src/momentos/useMomentos';
import { nomeDoEspaco } from '../../../src/lib/espaco';
import { IconeDoEspaco } from '../../../src/nos/IconeEspaco';

export default function MomentosRota() {
  const router = useRouter();
  const { espaco } = useEspaco();
  const { momentos, urls, primeiraCarga, erro, recarregar } = useMomentos();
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
