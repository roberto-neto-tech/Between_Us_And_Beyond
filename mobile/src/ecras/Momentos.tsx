// Lista dos momentos (só apresentação): a rota app/(tabs)/momentos/index.tsx liga-a ao useMomentos.
import { useCallback, useMemo, type ReactNode } from 'react';
import { ActivityIndicator, Text, View, type ImageSourcePropType } from 'react-native';
import type { Momento } from '../api';
import { CartaoMomento } from '../momentos/CartaoMomento';
import { t } from '../textos';
import { useTema } from '../tema';
import { Botao, Cabecalho, Cartao, EcraLista, IconeCaixa, Titulo, type Secao } from '../ui';

export type PropsMomentos = {
  /** Nome do espaço (cabeçalho). */
  nome: string;
  /** Ícone do espaço (32) no cabeçalho; sem ele, o coração da app. */
  icone?: ReactNode;
  momentos: Momento[];
  hoje: string;
  /** Fonte da foto de um caminho (null enquanto não há URL). */
  fonteDe: (caminho: string) => ImageSourcePropType | null;
  /** Fotos em slide nos cartões: segundos de cada foto (dos Parâmetros). */
  slidesSegundos?: number;
  /** Se as fotos estão a passar agora (começa no que está nos Parâmetros). */
  slidesLigados?: boolean;
  /** Botão play/pausa no cabeçalho (só aparece se algum momento tiver mais de uma foto). */
  aoAlternarSlides?: () => void;
  /** Toque longo no play/pausa: vai aos Parâmetros. */
  aoParametros?: () => void;
  /** Espaço só para leitura: sem "Novo momento". */
  fechado: boolean;
  primeiraCarga: boolean;
  aRecarregar: boolean;
  erro: string | null;
  aoNovo: () => void;
  aoAbrir: (id: string) => void;
  aoRecarregar: () => void;
  children?: ReactNode;
};

function subtitulo(n: number): string {
  if (n === 0) return t('momentos_zero');
  if (n === 1) return t('momentos_um');
  return t('momentos_n', { n });
}

export function Momentos(p: PropsMomentos) {
  const { c, d } = useTema();
  const { hoje, fonteDe, aoAbrir, slidesSegundos, slidesLigados = false } = p;
  // Uma só secção, sem título: a data de cada momento já está no cartão.
  const secoes = useMemo<Secao<Momento>[]>(() => (p.momentos.length > 0 ? [{ chave: 'todos', titulo: null, dados: p.momentos }] : []), [p.momentos]);
  const item = useCallback(
    (m: Momento) => (
      <CartaoMomento
        momento={m}
        hoje={hoje}
        capa={m.fotos[0] ? fonteDe(m.fotos[0]) : null}
        slides={slidesSegundos ? { fontes: m.fotos.map(fonteDe), segundos: slidesSegundos, pausa: !slidesLigados } : null}
        aoAbrir={aoAbrir}
        testID={`momento-${m.id}`}
      />
    ),
    [hoje, fonteDe, aoAbrir, slidesSegundos, slidesLigados],
  );
  const comVariasFotos = p.momentos.some((m) => m.fotos.length > 1);
  const botaoSlides =
    p.aoAlternarSlides && comVariasFotos
      ? {
          icone: slidesLigados ? ('pausa' as const) : ('play' as const),
          rotulo: t(slidesLigados ? 'momentos_slides_pausar' : 'momentos_slides_passar'),
          aoPremir: p.aoAlternarSlides,
          aoPremirLongo: p.aoParametros,
          rotuloLongo: t('momentos_slides_parametros'),
          testID: 'botao-slides',
        }
      : undefined;
  const vazio = !p.primeiraCarga && p.momentos.length === 0 && !p.erro;

  return (
    <>
      <EcraLista<Momento>
        secoes={secoes}
        chave={(m) => m.id}
        item={item}
        aRecarregar={p.aRecarregar}
        aoRecarregar={p.aoRecarregar}
        topo={
          <>
            <Cabecalho nome={p.nome} icone={p.icone} secundaria={botaoSlides} acao={p.fechado ? undefined : { icone: 'mais', rotulo: t('momentos_novo'), aoPremir: p.aoNovo }} />
            <Titulo titulo={t('momentos_titulo')} subtitulo={p.primeiraCarga ? undefined : subtitulo(p.momentos.length)} />
            {p.erro ? <ErroMomentos texto={p.erro} aoTentar={p.aoRecarregar} /> : null}
          </>
        }
        vazio={
          p.primeiraCarga ? (
            <ActivityIndicator color={c.suave} style={{ paddingVertical: d.esp.xxl }} />
          ) : vazio ? (
            <Vazio aoNovo={p.fechado ? undefined : p.aoNovo} />
          ) : null
        }
      />
      {p.children}
    </>
  );
}

/** Ainda sem momentos: ícone, convite curto e o atalho para o primeiro. */
function Vazio({ aoNovo }: { aoNovo?: () => void }) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  return (
    <View testID="momentos-vazio" style={{ alignItems: 'center', paddingTop: esp.xxl, gap: esp.l }}>
      <IconeCaixa nome="momentos" tamanho="g" testID="ic-momentos-vazio" />
      <View style={{ gap: esp.s, alignItems: 'center' }}>
        <Text accessibilityRole="header" style={{ ...tipo.secao, color: c.texto, textAlign: 'center' }}>
          {t('momentos_vazio_titulo')}
        </Text>
        <Text style={{ ...tipo.paragrafo, color: c.suave, textAlign: 'center', maxWidth: d.largura.texto }}>{t('momentos_vazio_texto')}</Text>
      </View>
      {aoNovo ? (
        <View style={{ alignSelf: 'stretch', paddingTop: esp.s }}>
          <Botao titulo={t('momentos_vazio_botao')} icone="mais" variante="secundario" aoPremir={aoNovo} testID="primeiro-momento" />
        </View>
      ) : null}
    </View>
  );
}

function ErroMomentos({ texto, aoTentar }: { texto: string; aoTentar: () => void }) {
  const { c, d } = useTema();
  return (
    <Cartao testID="erro-momentos">
      <View style={{ gap: d.esp.m }}>
        <Text accessibilityLiveRegion="polite" style={{ ...d.tipo.paragrafo, color: c.perigo }}>
          {texto}
        </Text>
        <Botao titulo={t('tentarOutraVez')} variante="neutro" aoPremir={aoTentar} />
      </View>
    </Cartao>
  );
}
