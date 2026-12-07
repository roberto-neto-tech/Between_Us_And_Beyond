import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTema } from '../tema';
import { fundoAcao, pontos135 } from './cores';
import { Icone, type NomeIcone } from './Icone';

type Props = {
  titulo: string;
  aoPremir: () => void;
  variante?: 'primario' | 'secundario' | 'perigo';
  aCarregar?: boolean;
  desativado?: boolean;
  icone?: NomeIcone;
  testID?: string;
};

export function Botao({ titulo, aoPremir, variante = 'primario', aCarregar = false, desativado = false, icone, testID }: Props) {
  const { c, d } = useTema();
  const { esp, raio, alt, tipo } = d;
  const acao = fundoAcao(c);
  const gradiente = variante === 'primario' ? acao.gradiente : undefined;
  const cores = {
    primario: { fundo: acao.cor, texto: c.sobreDestaque, borda: 'transparent' },
    secundario: { fundo: c.destaqueSuave, texto: c.destaqueTexto, borda: 'transparent' },
    perigo: { fundo: 'transparent', texto: c.perigo, borda: c.perigo },
  }[variante];
  const inativo = desativado || aCarregar;
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const pontos = pontos135(tam.w, tam.h);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityState={{ disabled: inativo, busy: aCarregar }}
      disabled={inativo}
      onPress={aoPremir}
      testID={testID}
    >
      {({ pressed }) => (
        <View
          testID={testID ? `${testID}-caixa` : undefined}
          onLayout={(e) => setTam({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
          style={{
            height: alt.botao,
            borderRadius: raio.botao,
            overflow: 'hidden',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: esp.s,
            paddingHorizontal: esp.l,
            backgroundColor: cores.fundo,
            borderWidth: variante === 'perigo' ? 1 : 0,
            borderColor: cores.borda,
            opacity: desativado ? 0.5 : pressed ? 0.85 : 1,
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
          ) : icone ? (
            <Icone nome={icone} tamanho={d.icone.p} cor={cores.texto} />
          ) : null}
          <Text style={{ ...tipo.botao, color: cores.texto }}>{titulo}</Text>
        </View>
      )}
    </Pressable>
  );
}
