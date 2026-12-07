// Catálogo dos componentes base (só em desenvolvimento ou num export com EXPO_PUBLIC_CATALOGO=1).
// ?tema=linho|lilas|salvia&modo=claro|escuro força o tema sem o guardar; ?defeito=1 mostra um
// ícone descentrado de propósito, para provar que `npm run visual` o apanha.
// Os textos daqui são só exemplos para ver os componentes: não aparecem a ninguém.
import { Redirect, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { TemaForcado, useTema } from '../../src/tema';
import { Avatar, Botao, BotaoIcone, Cabecalho, Cartao, Chip, Ecra, Icone, Linha, NOMES_ICONES, Titulo } from '../../src/ui';

const ATIVO = __DEV__ || process.env.EXPO_PUBLIC_CATALOGO === '1';
const nada = () => {};

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  const { c, d } = useTema();
  return (
    <View style={{ gap: d.esp.s }}>
      <Text style={{ ...d.tipo.rotulo, color: c.suave }}>{titulo}</Text>
      {children}
    </View>
  );
}

function Conteudo({ defeito }: { defeito: boolean }) {
  const { c, d, temas, temaId, escuro } = useTema();
  const { esp, tipo } = d;
  const nomeTema = temas.find((t) => t.id === temaId)?.nome ?? temaId;
  return (
    <Ecra>
      <Cabecalho nome="Entre Nós e Mais Além" acao={{ icone: 'mais', rotulo: 'Escrever', aoPremir: nada }} />
      <Titulo titulo="Catálogo" subtitulo={`${nomeTema} · ${escuro ? 'escuro' : 'claro'}`} />

      <Secao titulo="Botões">
        <Botao titulo="Guardar" aoPremir={nada} />
        <Botao titulo="Revelar como surpresa" variante="secundario" icone="cadeado" aoPremir={nada} />
        <Botao titulo="Apagar momento" variante="perigo" icone="lixo" aoPremir={nada} />
        <Botao titulo="A guardar" aCarregar aoPremir={nada} />
        <Botao titulo="Indisponível" desativado aoPremir={nada} />
      </Secao>

      <Secao titulo="Botões de ícone">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: esp.s }}>
          {NOMES_ICONES.map((n, i) => (
            <BotaoIcone key={n} icone={n} rotulo={n} variante={i === 0 ? 'destaque' : 'suave'} aoPremir={nada} />
          ))}
        </View>
      </Secao>

      {defeito ? (
        <Secao titulo="Defeito de propósito">
          {/* Centrado à mão com padding: é exatamente o que não se pode fazer. */}
          <View
            testID="ic-defeito"
            style={{
              width: d.alt.botaoIcone,
              height: d.alt.botaoIcone,
              borderRadius: d.raio.botao,
              backgroundColor: c.destaqueSuave,
              alignItems: 'center',
              paddingTop: 3,
            }}
          >
            <Icone nome="mais" cor={c.destaqueTexto} />
          </View>
        </Secao>
      ) : null}

      <Secao titulo="Cartão">
        <Cartao>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: esp.l }}>
            <Text style={{ ...tipo.corpoP, color: c.texto }}>Hoje · 7 dez</Text>
            <Chip texto="Às cegas" />
          </View>
          <View style={{ flexDirection: 'row', gap: esp.s }}>
            <Avatar nome="Roberto" quem="eu" />
            <View style={{ flex: 1, gap: esp.xs }}>
              <Text style={{ ...tipo.meta, color: c.suave, lineHeight: 24 }}>Tu</Text>
              <Text style={{ ...tipo.mao, color: c.texto }}>Riste-te do meu café queimado e fizeste outro sem dizer nada.</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: esp.s, marginTop: esp.l, paddingTop: esp.l, borderTopWidth: 1, borderTopColor: c.linha }}>
            <Avatar nome="Marina" quem="par" />
            <View style={{ flex: 1 }}>
              <Text style={{ ...tipo.meta, color: c.suave, lineHeight: 24 }}>Marina</Text>
              <Text style={{ ...tipo.meta, color: c.destaqueTexto }}>Já escreveu. Escreve a tua para ver.</Text>
            </View>
          </View>
        </Cartao>
      </Secao>

      <Secao titulo="Chips">
        <View style={{ flexDirection: 'row', gap: esp.s }}>
          <Chip texto="Às cegas" />
          <Chip texto="Revelado" icone="visto" />
          <Chip texto="Rascunho" variante="neutro" />
        </View>
      </Secao>

      <Secao titulo="Avatares">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.s }}>
          <Avatar nome="Roberto" quem="eu" tamanho={24} />
          <Avatar nome="Marina" quem="par" tamanho={24} />
          <Avatar nome="Roberto" quem="eu" tamanho={32} />
          <Avatar nome="Marina" quem="par" tamanho={32} />
          <Avatar nome="Roberto" quem="eu" tamanho={72} />
          <Avatar nome="Marina" quem="par" tamanho={72} />
        </View>
      </Secao>

      <Secao titulo="Linhas">
        <Cartao semPadding estilo={{ paddingHorizontal: esp.l }}>
          <Linha titulo="Nome e ícone" aoPremir={nada} />
          <Linha titulo="Lembrete diário" valor="21:00" aoPremir={nada} separador />
          <Linha titulo="Tema" valor={nomeTema} aoPremir={nada} separador />
          <Linha titulo="Versão" valor="1.0.0" separador />
        </Cartao>
      </Secao>
    </Ecra>
  );
}

export default function Catalogo() {
  const p = useLocalSearchParams<{ tema?: string; modo?: string; defeito?: string }>();
  if (!ATIVO) return <Redirect href="/" />;
  const modo = p.modo === 'escuro' || p.modo === 'claro' ? p.modo : undefined;
  return (
    <TemaForcado temaId={p.tema} modo={modo}>
      <Conteudo defeito={p.defeito === '1'} />
    </TemaForcado>
  );
}
