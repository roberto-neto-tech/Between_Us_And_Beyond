// Nós: o ecrã principal e as páginas de dentro (nome e ícone, definições, aparência, sobre…), numa pilha.
import { Stack } from 'expo-router';
import { useTema } from '../../../src/tema';

export default function LayoutNos() {
  const { c } = useTema();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.fundo } }} />;
}
