import { useState } from 'react';
import { Platform, type ViewStyle } from 'react-native';
import { useTema } from '../tema';

type AlvoFoco = { matches?: (seletor: string) => boolean };

/** O foco veio do teclado (`:focus-visible`)? Com o rato ou o dedo não se mostra o anel. */
export function eFocoVisivel(e: unknown): boolean {
  const ev = e as { target?: AlvoFoco; nativeEvent?: { target?: AlvoFoco } } | null;
  const alvo = ev?.target ?? ev?.nativeEvent?.target;
  if (!alvo?.matches) return true;
  try {
    return alvo.matches(':focus-visible');
  } catch {
    return true;
  }
}

/**
 * Anel de foco visível no web (navegação por teclado): contorno de 2 no destaque, fora da caixa,
 * sem mexer nas medidas. No telemóvel não há anel (o foco por teclado não se usa).
 */
export function useFocoVisivel() {
  const { c } = useTema();
  const [foco, setFoco] = useState(false);
  const web = Platform.OS === 'web';
  const props = {
    onFocus: (e: unknown) => setFoco(web && eFocoVisivel(e)),
    onBlur: () => setFoco(false),
  };
  // `outlineStyle: 'none'` só existe no react-native-web (tira o contorno do navegador).
  const anel: ViewStyle | null = !web
    ? null
    : foco
      ? { outlineStyle: 'solid', outlineWidth: 2, outlineColor: c.destaqueTexto, outlineOffset: 2 }
      : ({ outlineStyle: 'none' } as unknown as ViewStyle);
  return { foco, props, anel };
}
