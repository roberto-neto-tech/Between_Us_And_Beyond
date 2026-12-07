import { useEffect } from 'react';
import { Stack } from 'expo-router';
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
import { TemaProvider, useTema } from '../src/tema';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Raiz() {
  const { escuro, c } = useTema();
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

  useEffect(() => {
    if (pronto) SplashScreen.hideAsync().catch(() => {});
  }, [pronto]);

  if (!pronto) return null;
  return (
    <TemaProvider>
      <Raiz />
    </TemaProvider>
  );
}
