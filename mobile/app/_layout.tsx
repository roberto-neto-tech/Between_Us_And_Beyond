import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque';
import { Onest_400Regular, Onest_600SemiBold } from '@expo-google-fonts/onest';
import { Caveat_500Medium } from '@expo-google-fonts/caveat';
import { StatusBar } from 'expo-status-bar';
import { useTema } from '../src/tema';

export default function RootLayout() {
  const { escuro } = useTema();
  const [pronto] = useFonts({
    BricolageGrotesque_700Bold,
    Onest_400Regular,
    Onest_600SemiBold,
    Caveat_500Medium,
  });
  if (!pronto) return null;
  return (
    <>
      <StatusBar style={escuro ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
