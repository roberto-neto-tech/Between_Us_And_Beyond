// Web: separadores Diário · Momentos · Nós com a barra desenhada à medida (BarraTabs), igual às
// maquetas e aos screenshots das lojas. No iOS e no Android a barra é a nativa (_layout.tsx).
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { separadores } from '../../src/ecras/separadores';
import { useAvisosSeparadores } from '../../src/estado/useAvisosSeparadores';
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
  useAvisosSeparadores();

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
