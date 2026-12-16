// Ligações dos avisos enquanto os separadores estão montados (comum à barra nativa e à da web).
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { aoAtualizarDiario, destinoDoAviso, ligarAvisos } from '../lib/avisos';
import { useEspaco } from './espaco';
import { reregistarSeAceite } from './ofertaAvisos';
import { useSessao } from './sessao';

export function useAvisosSeparadores() {
  const router = useRouter();
  const { recarregar } = useEspaco();
  const { userId } = useSessao();

  // Avisos com a app aberta e o regresso ao primeiro plano recarregam o espaço (e o diário, Task 11);
  // tocar num aviso leva ao destino dele.
  useEffect(() => {
    const parar = aoAtualizarDiario(() => void recarregar());
    const desligar = ligarAvisos({ aoTocar: (d) => router.navigate(destinoDoAviso(d)) });
    return () => {
      parar();
      desligar();
    };
  }, [recarregar, router]);

  // Se esta conta aceitou os avisos e a permissão continua dada (ex.: voltou a entrar depois de
  // terminar sessão), regista este aparelho outra vez sem perguntar. Se a sessão mudar a meio
  // (terminar sessão), o registo é cancelado. A primeira pergunta é feita depois da primeira
  // particularidade (Task 11).
  useEffect(() => {
    if (!userId) return;
    let vivo = true;
    void reregistarSeAceite(userId, () => vivo);
    return () => {
      vivo = false;
    };
  }, [userId]);
}
