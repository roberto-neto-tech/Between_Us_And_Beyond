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
  // Invólucro a toda a largura (margens de 16 do ecrã); o texto fica numa coluna estreita ao centro.
  return (
    <View>
      <Text
        accessibilityLiveRegion="polite"
        style={{ ...d.tipo.ajuda, color: c.perigo, textAlign: 'center', maxWidth: d.largura.texto, alignSelf: 'center' }}
      >
        {texto}
      </Text>
    </View>
  );
}

/** Linha fina com texto ao meio ("ou com o email"). */
export function Divisor({ texto }: { texto: string }) {
  const { c, d } = useTema();
  const linha = { flex: 1, height: 1, backgroundColor: c.linhaForte };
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

/** Título pequeno (maiúsculas) por cima de um grupo de linhas ou de um cartão. */
export function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  const { c, d } = useTema();
  return (
    <View style={{ gap: d.esp.s }}>
      <Text accessibilityRole="header" style={{ ...d.tipo.rotulo, color: c.suave }}>
        {titulo}
      </Text>
      {children}
    </View>
  );
}
