// Separadores Diário · Momentos · Nós, com a barra desenhada à medida (BarraTabs) e os avisos ligados.
import { useRouter } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { separadores } from '../../src/ecras/separadores';
import { useEspaco } from '../../src/estado/espaco';
import { reregistarSeAceite } from '../../src/estado/ofertaAvisos';
import { useSessao } from '../../src/estado/sessao';
import { aoAtualizarDiario, destinoDoAviso, ligarAvisos } from '../../src/lib/avisos';
import { useTema } from '../../src/tema';
import { BarraTabs, ComBarraTabs } from '../../src/ui';

const ITENS = separadores();

function Barra({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const ativa = state.routes[state.index];
  const rota = (nome: string) => state.routes.find((r) => r.name === nome);
  return (
    <BarraTabs
      itens={ITENS.filter((it) => rota(it.chave))}
      ativo={ativa?.name ?? ''}
      aoEscolher={(nome) => {
        const r = rota(nome);
        if (!r) return;
        const ev = emitter.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
        if (r.key !== ativa?.key && !ev.defaultPrevented) navigateToTab(r.key);
      }}
      aoPremirLongo={(nome) => {
        const r = rota(nome);
        if (r) emitter.emit({ type: 'tabLongPress', target: r.key });
      }}
      testID="barra-tabs"
    />
  );
}

export default function LayoutSeparadores() {
  const { c } = useTema();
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

  return (
    <ComBarraTabs.Provider value>
      <Tabs
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.fundo } }}
        tabBar={(p) => <Barra {...p} />}
      >
        {ITENS.map((it) => (
          <Tabs.Screen key={it.chave} name={it.chave} options={{ title: it.rotulo }} />
        ))}
      </Tabs>
    </ComBarraTabs.Provider>
  );
}
