// Oferta dos avisos: a folha "Queres saber quando o teu par escrever?" aparece uma só vez por aparelho,
// depois de a pessoa gravar a primeira particularidade (a Task 11 chama `oferecer()` depois de gravar).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { FolhaAvisos } from '../ecras/FolhaAvisos';
import { avisosDisponiveis, pedirPermissaoERegistar, permissaoDada } from '../lib/avisos';

export const CHAVE_OFERTA = 'avisos.oferecido.v1';

export type DecisaoOferta = 'nada' | 'registar' | 'perguntar';

/** O que fazer quando se pode oferecer os avisos (puro). */
export function decidirOferta(s: { disponivel: boolean; oferecido: boolean; permissao: boolean }): DecisaoOferta {
  // Sem avisos aqui (web, simulador, EAS por configurar): não se marca, para oferecer quando houver.
  if (!s.disponivel || s.oferecido) return 'nada';
  return s.permissao ? 'registar' : 'perguntar';
}

async function lerOferecido(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(CHAVE_OFERTA)) === '1';
  } catch {
    return false;
  }
}

async function marcarOferecido(): Promise<void> {
  try {
    await AsyncStorage.setItem(CHAVE_OFERTA, '1');
  } catch {
    // Sem armazenamento: no pior caso volta a perguntar noutra altura.
  }
}

/**
 * `oferecer()` mostra a folha dos avisos se ainda não foi oferecida neste aparelho (e regista sem
 * perguntar se a permissão já estiver dada). `folha` tem de ser posta no ecrã que chama `oferecer`.
 */
export function useOfertaAvisos(): { oferecer: () => Promise<void>; folha: ReactElement } {
  const [visivel, setVisivel] = useState(false);
  const aDecidir = useRef(false);

  const oferecer = useCallback(async () => {
    if (aDecidir.current) return;
    aDecidir.current = true;
    try {
      const disponivel = avisosDisponiveis();
      const [oferecido, permissao] = disponivel ? await Promise.all([lerOferecido(), permissaoDada()]) : [false, false];
      const decisao = decidirOferta({ disponivel, oferecido, permissao });
      if (decisao === 'nada') return;
      await marcarOferecido();
      if (decisao === 'registar') await pedirPermissaoERegistar();
      else setVisivel(true);
    } finally {
      aDecidir.current = false;
    }
  }, []);

  const aoSim = useCallback(() => {
    setVisivel(false);
    void pedirPermissaoERegistar();
  }, []);
  const aoAgoraNao = useCallback(() => setVisivel(false), []);

  return { oferecer, folha: <FolhaAvisos visivel={visivel} aoSim={aoSim} aoAgoraNao={aoAgoraNao} /> };
}
