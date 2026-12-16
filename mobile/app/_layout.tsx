import { Fragment, useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Caveat_500Medium, Caveat_600SemiBold } from '@expo-google-fonts/caveat';
import { StatusBar } from 'expo-status-bar';
import { EspacoProvider, useEspaco } from '../src/estado/espaco';
import { ParametrosProvider } from '../src/estado/parametros';
import { redirecionar } from '../src/estado/rota';
import { SessaoProvider, useSessao } from '../src/estado/sessao';
import { DEV_ATIVO } from '../src/lib/dev';
import { TemaProvider, useTema } from '../src/tema';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Na web, o expo-router dá sempre área segura zero. Na demonstração (screenshots das lojas,
// store/screenshots.mjs) lê-se a do navegador (env(safe-area-inset-*)), para os ecrãs ficarem como
// num telemóvel com barra de estado. Fora da demonstração não muda nada.
const AreaSegura = process.env.EXPO_PUBLIC_DEMO === '1' && Platform.OS === 'web' ? SafeAreaProvider : Fragment;

function Raiz({ fontesProntas }: { fontesProntas: boolean }) {
  const { escuro, c } = useTema();
  const { userId } = useSessao();
  const { espaco, eu, carregando, erro } = useEspaco();
  const segments = useSegments();
  const router = useRouter();
  const caminho = segments.join('/');
  // As rotas de desenvolvimento (catálogo, ecrãs de exemplo) abrem sem conta.
  const emDev = DEV_ATIVO && segments[0] === 'dev';

  // O Provider só monta os filhos depois de ler o tema guardado: aqui o tema já está pronto.
  // O splash fica até se saber para onde ir, para não piscar o ecrã de entrar.
  const pronto = fontesProntas && (emDev || !carregando);
  useEffect(() => {
    if (pronto) SplashScreen.hideAsync().catch(() => {});
  }, [pronto]);

  // Leva cada pessoa ao passo em que está: entrar → perfil → espaço → diário.
  // Com erro ao carregar (ex.: sem rede), o início mostra o erro e "Tentar outra vez".
  useEffect(() => {
    if (emDev || carregando) return;
    const conta = { sessao: !!userId, perfil: !!eu, espaco: !!espaco, erro: !!erro };
    const para = redirecionar(caminho ? caminho.split('/') : [], conta);
    if (para) router.replace(para);
  }, [emDev, carregando, erro, caminho, userId, eu, espaco, router]);

  return (
    <>
      <StatusBar style={escuro ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.fundo } }} />
    </>
  );
}

export default function RootLayout() {
  const [carregadas, erro] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    Caveat_500Medium,
    Caveat_600SemiBold,
  });
  // Se as letras falharem, a app abre na mesma com a letra do sistema.
  const pronto = carregadas || erro !== null;

  if (!pronto) return null;
  return (
    <AreaSegura>
      <TemaProvider>
        <SessaoProvider>
          <EspacoProvider>
            <ParametrosProvider>
              <Raiz fontesProntas={pronto} />
            </ParametrosProvider>
          </EspacoProvider>
        </SessaoProvider>
      </TemaProvider>
    </AreaSegura>
  );
}
