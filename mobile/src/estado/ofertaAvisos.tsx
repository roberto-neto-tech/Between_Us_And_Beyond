// Oferta dos avisos: a folha "Queres saber quando o teu par escrever?" aparece uma só vez por conta
// neste aparelho, depois de a pessoa gravar a primeira particularidade (a Task 11 chama `oferecer()`).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { FolhaAvisos } from '../ecras/FolhaAvisos';
import { avisosDisponiveis, pedirPermissaoERegistar, permissaoDada } from '../lib/avisos';
import { useSessao } from './sessao';

/** Chave por conta: noutra conta no mesmo aparelho volta a perguntar-se. */
export const chaveOferta = (userId: string) => `avisos.oferecido.v1.${userId}`;

/** `perguntado`: a folha já apareceu (e disse "Agora não" ou fechou). `aceite`: quer avisos. */
type Resposta = 'perguntado' | 'aceite';

export type DecisaoOferta = 'nada' | 'registar' | 'perguntar';

/** O que fazer quando se pode oferecer os avisos (puro). */
export function decidirOferta(s: { disponivel: boolean; oferecido: boolean; permissao: boolean }): DecisaoOferta {
  // Sem avisos aqui (web, simulador, EAS por configurar): não se marca, para oferecer quando houver.
  if (!s.disponivel || s.oferecido) return 'nada';
  return s.permissao ? 'registar' : 'perguntar';
}

async function ler(userId: string): Promise<Resposta | null> {
  try {
    const v = await AsyncStorage.getItem(chaveOferta(userId));
    return v === 'perguntado' || v === 'aceite' ? v : null;
  } catch {
    return null;
  }
}

async function guardar(userId: string, r: Resposta): Promise<void> {
  try {
    await AsyncStorage.setItem(chaveOferta(userId), r);
  } catch {
    // Sem armazenamento: no pior caso volta a perguntar noutra altura.
  }
}

/**
 * Ao abrir os separadores: se esta conta aceitou os avisos e a permissão continua dada, regista o
 * aparelho outra vez (ex.: depois de terminar sessão e voltar a entrar, o token foi apagado).
 * `continuar` diz se a sessão ainda é a mesma: se terminar a meio, não se regista nada.
 */
export async function reregistarSeAceite(userId: string, continuar: () => boolean): Promise<boolean> {
  if (!avisosDisponiveis()) return false;
  if ((await ler(userId)) !== 'aceite' || !continuar()) return false;
  if (!(await permissaoDada()) || !continuar()) return false;
  return (await pedirPermissaoERegistar({ continuar })) === 'ok';
}

/**
 * `oferecer()` mostra a folha dos avisos se ainda não foi oferecida a esta conta neste aparelho (e
 * regista sem perguntar se a permissão já estiver dada). `folha` tem de ser posta no ecrã que chama `oferecer`.
 */
export function useOfertaAvisos(): { oferecer: () => Promise<void>; folha: ReactElement } {
  const { userId } = useSessao();
  const [visivel, setVisivel] = useState(false);
  const aDecidir = useRef(false);
  const atual = useRef(userId);
  useEffect(() => {
    atual.current = userId;
  }, [userId]);

  const oferecer = useCallback(async () => {
    if (!userId || aDecidir.current) return;
    aDecidir.current = true;
    const continuar = () => atual.current === userId;
    try {
      const disponivel = avisosDisponiveis();
      const [oferecido, permissao] = disponivel ? await Promise.all([ler(userId).then((r) => r !== null), permissaoDada()]) : [false, false];
      const decisao = decidirOferta({ disponivel, oferecido, permissao });
      if (decisao === 'nada' || !continuar()) return;
      if (decisao === 'registar') {
        await guardar(userId, 'aceite');
        await pedirPermissaoERegistar({ continuar });
      } else {
        await guardar(userId, 'perguntado');
        setVisivel(true);
      }
    } finally {
      aDecidir.current = false;
    }
  }, [userId]);

  const aoSim = useCallback(() => {
    setVisivel(false);
    if (!userId) return;
    void guardar(userId, 'aceite').then(() => pedirPermissaoERegistar({ continuar: () => atual.current === userId }));
  }, [userId]);
  const aoAgoraNao = useCallback(() => setVisivel(false), []);

  return { oferecer, folha: <FolhaAvisos visivel={visivel} aoSim={aoSim} aoAgoraNao={aoAgoraNao} /> };
}
