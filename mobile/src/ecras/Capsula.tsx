// Nós → Cápsulas → uma cápsula (só apresentação). Uma carta para mim que ainda ninguém abriu é sempre
// um envelope: a carta só aparece depois de "Abrir" resultar, e é a que essa chamada devolve (a lista
// já a traz quando chega o dia, mas o ecrã não lhe toca). Fica só no estado deste ecrã, nunca em disco.
import { useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, Platform, Text, View } from 'react-native';
import type { Capsula as TipoCapsula } from '../api';
import { textoAberta, textoAbre } from '../capsulas/seccoes';
import { diaPorExtenso } from '../lib/datas';
import { t } from '../textos';
import { useTema } from '../tema';
import { BarraVoltar, Botao, Cartao, Ecra, Folha, IconeCaixa } from '../ui';
import { ErroGeral } from './comum';
import { ErroCarregar, Nota } from './Perguntas';

/** Quanto dura abrir o envelope, ao todo (metade a sair o envelope, metade a entrar a carta). */
export const DURACAO_ABRIR = 600;

export type PropsCapsula = {
  /** null: não existe, ou ainda está a carregar (com `aCarregar`). */
  capsula: TipoCapsula | null;
  euId: string | null;
  /** O nome de quem escreveu ou de quem recebe (null: já não está cá). */
  nomeDe: (userId: string | null) => string | null;
  /** Hoje (AAAA-MM-DD), na data do telemóvel. */
  hoje: string;
  /** Espaço só para leitura: sem editar nem apagar. */
  fechado: boolean;
  aCarregar: boolean;
  erro: string | null;
  aoRecarregar: () => void;
  /** Abre no servidor e devolve a cápsula com a carta; rejeita se falhar. */
  aoAbrir: () => Promise<TipoCapsula>;
  aoEditar: () => void;
  /** Apaga e sai do ecrã; rejeita se falhar. */
  aoApagar: () => Promise<void>;
  erroDe: (e: unknown) => string;
  aoVoltar: () => void;
  /** Só para os estados de exemplo (/dev/ecra): a folha de apagar já aberta. */
  apagarInicial?: boolean;
};

export function Capsula(p: PropsCapsula) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  // A cápsula como "Abrir" a devolveu: é daqui (e só daqui) que vem a carta de uma que estava por abrir.
  const [aberta, setAberta] = useState<TipoCapsula | null>(null);
  const [fase, setFase] = useState<'parada' | 'a-pedir' | 'a-abrir'>('parada');
  const [erro, setErro] = useState<string | null>(null);
  const [apagar, setApagar] = useState(!!p.apagarInicial);
  const [aApagar, setAApagar] = useState(false);
  const [erroApagar, setErroApagar] = useState<string | null>(null);
  const [envelope] = useState(() => new Animated.Value(0));
  const [carta] = useState(() => new Animated.Value(1));
  // Posto antes de qualquer await: um duplo toque não abre nem apaga duas vezes.
  const ocupado = useRef(false);

  const barra = <BarraVoltar rotuloVoltar={t('capsulas_voltar')} aoVoltar={p.aoVoltar} titulo={t('capsulas_curto')} />;
  const k = p.capsula;
  if (!k) {
    return (
      <Ecra>
        {barra}
        {p.erro ? (
          <ErroCarregar texto={p.erro} aoTentar={p.aoRecarregar} />
        ) : p.aCarregar ? (
          <ActivityIndicator color={c.suave} style={{ paddingVertical: esp.xxl }} />
        ) : (
          <Nota texto={t('capsulas_nao_existe')} />
        )}
      </Ecra>
    );
  }

  const minha = k.autorId === p.euId;
  const abertaEm = aberta?.abertaEm ?? k.abertaEm;
  // Para mim e por abrir (ou ainda a abrir): só o envelope, venha o que vier em `k.texto`.
  const fechada = !minha && (fase === 'a-abrir' || (aberta === null && k.abertaEm === null));
  const texto = fechada ? null : minha || k.abertaEm !== null ? (aberta?.texto ?? k.texto) : (aberta?.texto ?? null);
  const nome = p.nomeDe(minha ? k.destinatarioId : k.autorId);
  const quem = nome ? t(minha ? 'capsulas_para' : 'capsulas_de', { nome }) : null;
  const quando = abertaEm ? textoAberta(abertaEm) : minha && k.abreEm <= p.hoje ? t('capsulas_desde', { data: diaPorExtenso(k.abreEm) }) : textoAbre(k);
  // Edita-se enquanto não fica pronta para quem a recebe; apaga-se enquanto ninguém a abriu (mesmo já pronta).
  const podeEditar = minha && k.editavel && !p.fechado;
  const podeApagar = minha && abertaEm === null && k.destinatarioId !== null && !p.fechado;

  const abrir = async () => {
    if (ocupado.current) return;
    ocupado.current = true;
    setFase('a-pedir');
    setErro(null);
    try {
      const [nova, reduzir] = await Promise.all([p.aoAbrir(), AccessibilityInfo.isReduceMotionEnabled().catch(() => false)]);
      setAberta(nova);
      if (reduzir) {
        // Com "reduzir movimento", a carta aparece logo.
        setFase('parada');
        ocupado.current = false;
        return;
      }
      const meio = { duration: DURACAO_ABRIR / 2, useNativeDriver: Platform.OS !== 'web' };
      carta.setValue(0);
      setFase('a-abrir');
      Animated.timing(envelope, { ...meio, toValue: 1, easing: Easing.in(Easing.cubic) }).start(() => {
        setFase('parada');
        ocupado.current = false;
        Animated.timing(carta, { ...meio, toValue: 1, easing: Easing.out(Easing.cubic) }).start();
      });
    } catch (e) {
      setErro(p.erroDe(e));
      setFase('parada');
      ocupado.current = false;
    }
  };

  const confirmarApagar = async () => {
    if (ocupado.current) return;
    ocupado.current = true;
    setAApagar(true);
    setErroApagar(null);
    try {
      await p.aoApagar();
    } catch (e) {
      setErroApagar(p.erroDe(e));
    } finally {
      ocupado.current = false;
      setAApagar(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra>
        {barra}
        {fechada ? (
          // O envelope: ao abrir, cresce um pouco e desvanece.
          <Animated.View
            testID="envelope"
            style={{
              opacity: envelope.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
              transform: [{ scale: envelope.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }],
            }}
          >
            <Cartao estilo={k.pronta ? { borderColor: c.linhaForte } : undefined}>
              <View style={{ alignItems: 'center', gap: esp.l, paddingVertical: esp.l }}>
                <IconeCaixa nome="envelope" tamanho="g" testID="ic-envelope" />
                <View style={{ alignItems: 'center', gap: esp.xs }}>
                  <Text accessibilityRole="header" style={{ ...tipo.tituloM, color: c.texto, textAlign: 'center' }}>
                    {k.titulo}
                  </Text>
                  {quem ? <Text style={{ ...tipo.subtitulo, color: c.suave, textAlign: 'center' }}>{quem}</Text> : null}
                </View>
                {k.pronta ? (
                  <View style={{ alignSelf: 'stretch', gap: esp.m }}>
                    <Botao titulo={t('capsulas_abrir')} aoPremir={() => void abrir()} aCarregar={fase !== 'parada'} testID="abrir" />
                    <ErroGeral texto={erro} />
                  </View>
                ) : (
                  <Text style={{ ...tipo.nota, color: c.suave, textAlign: 'center' }}>{textoAbre(k)}</Text>
                )}
              </View>
            </Cartao>
          </Animated.View>
        ) : (
          <Animated.View
            style={{ gap: esp.l, opacity: carta, transform: [{ translateY: carta.interpolate({ inputRange: [0, 1], outputRange: [esp.m, 0] }) }] }}
          >
            <View style={{ gap: esp.xs }}>
              <Text accessibilityRole="header" style={{ ...tipo.tituloM, color: c.texto }}>
                {k.titulo}
              </Text>
              <Text style={{ ...tipo.subtitulo, color: c.suave }}>{quem ? `${quem} · ${quando}` : quando}</Text>
            </View>
            {texto !== null ? (
              <Cartao testID="carta">
                <Text style={{ ...tipo.mao, color: c.texto }}>{texto}</Text>
              </Cartao>
            ) : null}
            {podeEditar || podeApagar ? (
              <View style={{ gap: esp.m }}>
                {podeEditar ? <Botao titulo={t('capsulas_editar')} icone="editar" variante="secundario" aoPremir={p.aoEditar} testID="editar" /> : null}
                {podeApagar ? (
                  <Botao
                    titulo={t('capsulas_apagar')}
                    variante="perigo"
                    aoPremir={() => {
                      setErroApagar(null);
                      setApagar(true);
                    }}
                    testID="apagar"
                  />
                ) : null}
              </View>
            ) : null}
          </Animated.View>
        )}
      </Ecra>
      <Folha
        visivel={apagar}
        aoFechar={() => setApagar(false)}
        icone="lixo"
        titulo={t('capsulas_apagar_pergunta')}
        texto={t('capsulas_apagar_texto')}
        testID="folha-apagar"
      >
        <ErroGeral texto={erroApagar} />
        <Botao titulo={t('objetivos_apagar_sim')} variante="perigo" aoPremir={() => void confirmarApagar()} aCarregar={aApagar} testID="confirmar-apagar" />
        <Botao titulo={t('objetivos_cancelar')} variante="neutro" aoPremir={() => setApagar(false)} desativado={aApagar} />
      </Folha>
    </View>
  );
}
