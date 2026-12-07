// Peças partilhadas pelos ecrãs de entrada (entrar e primeira vez).
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useTema } from '../tema';
import { Marca, Titulo } from '../ui';

/** Topo dos ecrãs de entrada: marca 72 + título e subtítulo ao centro. */
export function Heroi({ titulo, subtitulo }: { titulo: string; subtitulo: string }) {
  const { d } = useTema();
  return (
    <View style={{ gap: d.esp.l }}>
      <Marca />
      <Titulo titulo={titulo} subtitulo={subtitulo} centrado />
    </View>
  );
}

/** Erro geral (não ligado a um campo), ao centro, por baixo das ações. */
export function ErroGeral({ texto }: { texto?: string | null }) {
  const { c, d } = useTema();
  if (!texto) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={{ ...d.tipo.erro, color: c.perigo, textAlign: 'center', maxWidth: d.largura.texto, alignSelf: 'center' }}>
      {texto}
    </Text>
  );
}

/** Linha fina com texto ao meio ("ou com o email"). */
export function Divisor({ texto }: { texto: string }) {
  const { c, d } = useTema();
  const linha = { flex: 1, height: 1, backgroundColor: c.linha };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: d.esp.m }}>
      <View style={linha} />
      <Text style={{ ...d.tipo.meta, color: c.suave }}>{texto}</Text>
      <View style={linha} />
    </View>
  );
}

/** Grupo de ações empilhadas (botões a 12 uns dos outros). */
export function Acoes({ children }: { children: ReactNode }) {
  const { d } = useTema();
  return <View style={{ gap: d.esp.m }}>{children}</View>;
}
