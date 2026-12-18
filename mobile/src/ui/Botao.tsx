import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { ajustarParaContraste, useTema } from '../tema';
import { fundoAcao, pontos135 } from './cores';
import { useFocoVisivel } from './foco';
import { Icone, type NomeIcone } from './Icone';
import { LogoGoogle } from './LogoGoogle';

type Props = {
  titulo: string;
  aoPremir: () => void;
  /** `neutro`: fundo do cartão com borda (entrar com terceiros, ações calmas). */
  variante?: 'primario' | 'secundario' | 'neutro' | 'perigo';
  aCarregar?: boolean;
  desativado?: boolean;
  icone?: NomeIcone;
  /** Logótipo de marca à esquerda do título (em vez de um ícone). */
  logo?: 'google';
  testID?: string;
};

export function Botao({ titulo, aoPremir, variante = 'primario', aCarregar = false, desativado = false, icone, logo, testID }: Props) {
  const { c, d } = useTema();
  const { esp, raio, alt, tipo } = d;
  const acao = fundoAcao(c);
  const gradiente = variante === 'primario' && !desativado ? acao.gradiente : undefined;
  const corVariante = {
    primario: { fundo: acao.cor, texto: acao.texto, borda: 'transparent' },
    secundario: { fundo: c.destaqueSuave, texto: ajustarParaContraste(c.destaqueTexto, c.destaqueSuave), borda: 'transparent' },
    neutro: { fundo: c.cartao, texto: c.texto, borda: c.linhaForte },
    perigo: { fundo: 'transparent', texto: c.perigo, borda: c.perigo },
  }[variante];
  // Desativado: sem cor de ação (vê-se que não dá), mas opaco e com texto suave, que se lê bem.
  // O perigo desativado continua a ser perigo, mas esbatido: vê-se o que é e que ainda não dá.
  const perigoEsbatido = desativado && variante === 'perigo';
  const cores = desativado && !perigoEsbatido ? { fundo: c.cartao, texto: c.suave, borda: c.linhaForte } : corVariante;
  const inativo = desativado || aCarregar;
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const pontos = pontos135(tam.w, tam.h);
  const foco = useFocoVisivel();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityState={{ disabled: inativo, busy: aCarregar }}
      disabled={inativo}
      onPress={aoPremir}
      testID={testID}
      {...foco.props}
      style={[{ borderRadius: raio.botao, borderCurve: 'continuous' }, foco.anel]}
    >
      {({ pressed }) => (
        <View
          testID={testID ? `${testID}-caixa` : undefined}
          onLayout={(e) => setTam({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
          style={{
            height: alt.botao,
            borderRadius: raio.botao, borderCurve: 'continuous',
            overflow: 'hidden',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: esp.s,
            paddingHorizontal: esp.l,
            backgroundColor: cores.fundo,
            borderWidth: cores.borda === 'transparent' ? 0 : 1,
            borderColor: cores.borda,
            opacity: perigoEsbatido ? 0.5 : pressed && !inativo ? 0.85 : 1,
          }}
        >
          {gradiente ? (
            <LinearGradient
              testID="botao-gradiente"
              colors={gradiente}
              start={pontos.start}
              end={pontos.end}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          {aCarregar ? (
            <ActivityIndicator testID="botao-indicador" size="small" color={cores.texto} />
          ) : logo === 'google' ? (
            <LogoGoogle tamanho={d.icone.p} />
          ) : icone ? (
            <Icone nome={icone} tamanho={d.icone.p} cor={cores.texto} />
          ) : null}
          <Text style={{ ...tipo.botao, color: cores.texto }}>{titulo}</Text>
        </View>
      )}
    </Pressable>
  );
}
