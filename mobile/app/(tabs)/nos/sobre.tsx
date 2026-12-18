// Sobre: versão (app.json) e a política de privacidade (extra.privacidadeUrl).
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Linking } from 'react-native';
import { Sobre } from '../../../src/ecras/Sobre';

// O endereço vem de app.json → expo.extra.privacidadeUrl. Enquanto lá estiver o endereço provisório
// (example.com, ver docs/lancamento.md), a ligação não aparece.
function urlPrivacidade(): string | null {
  const u = (Constants.expoConfig?.extra as { privacidadeUrl?: unknown } | undefined)?.privacidadeUrl;
  return typeof u === 'string' && /^https:\/\//.test(u) && !/^https:\/\/([^/]+\.)?example\.com(\/|$)/.test(u) ? u : null;
}

export default function SobreRota() {
  const router = useRouter();
  const url = urlPrivacidade();
  return (
    <Sobre
      versao={Constants.expoConfig?.version ?? '1.0.0'}
      aoPrivacidade={url ? () => void Linking.openURL(url).catch(() => {}) : null}
      aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/nos'))}
    />
  );
}
