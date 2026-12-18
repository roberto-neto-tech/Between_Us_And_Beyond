// Separadores Diário · Momentos · Nós com a barra nativa: Liquid Glass no iOS 26+ (barra clássica
// nas versões anteriores) e Material 3 no Android. Na web fica a barra das maquetas (_layout.web.tsx).
import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';
import { separadores } from '../../src/ecras/separadores';
import { useAvisosSeparadores } from '../../src/estado/useAvisosSeparadores';
import { useTema } from '../../src/tema';
import { ComBarraTabs } from '../../src/ui';

/** SF Symbols (iOS) e Material Symbols (Android) equivalentes aos ícones desenhados das maquetas. */
const ICONES = {
  diario: { sf: { default: 'book.closed', selected: 'book.closed.fill' }, md: 'menu_book' },
  momentos: { sf: { default: 'photo.on.rectangle', selected: 'photo.fill.on.rectangle.fill' }, md: 'photo_library' },
  nos: { sf: { default: 'heart', selected: 'heart.fill' }, md: 'favorite' },
} as const;

const ITENS = separadores();

export default function LayoutSeparadores() {
  const { c } = useTema();
  useAvisosSeparadores();
  const android = Platform.OS === 'android';

  return (
    <ComBarraTabs.Provider value>
      <NativeTabs
        // iOS: o vidro encolhe a barra ao descer e volta ao subir, como nas apps da Apple.
        minimizeBehavior="onScrollDown"
        tintColor={c.destaqueTexto}
        // Android (Material 3): cores do tema, porque aqui a barra não é de vidro.
        backgroundColor={android ? c.barraTabs : undefined}
        indicatorColor={android ? c.destaqueSuave : undefined}
        iconColor={android ? { default: c.suave, selected: c.destaqueTexto } : undefined}
        labelStyle={android ? { default: { color: c.suave }, selected: { color: c.destaqueTexto } } : undefined}
      >
        {ITENS.map((it) => {
          const ic = ICONES[it.chave as keyof typeof ICONES];
          return (
            <NativeTabs.Trigger
              key={it.chave}
              name={it.chave}
              contentStyle={{ backgroundColor: c.fundo }}
              // Os ecrãs já somam a área segura (Ecra/EcraLista); sem isto o Diário, que não tem
              // pilha por dentro, ficava com a margem de cima a dobrar.
              disableAutomaticContentInsets
            >
              <NativeTabs.Trigger.Icon sf={ic.sf} md={ic.md} />
              <NativeTabs.Trigger.Label>{it.rotulo}</NativeTabs.Trigger.Label>
            </NativeTabs.Trigger>
          );
        })}
      </NativeTabs>
    </ComBarraTabs.Provider>
  );
}
