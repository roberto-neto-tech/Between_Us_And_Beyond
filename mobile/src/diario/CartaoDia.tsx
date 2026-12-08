// Um dia do diário: a minha metade ("Tu") e a do par. O texto do par só aparece depois de eu escrever
// o meu (o servidor nem o envia antes); até lá, um bloco desfocado sobre linhas fictícias fixas.
import { BlurTargetView, BlurView } from 'expo-blur';
import { memo, useRef, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { DiaDiario } from '../api';
import { diasAtras, formatarDia, podeEscrever } from '../lib/datas';
import { t } from '../textos';
import { ajustarParaContraste, useTema } from '../tema';
import { AcaoTexto, Avatar, Cartao, Chip, Icone } from '../ui';

/** Larguras das linhas fictícias por baixo do desfoque (fixas: nunca há texto real por baixo). */
export const LINHAS_FICTICIAS = ['100%', '86%', '58%'] as const;

type Pessoa = { nome: string };

/** Altura de linha da explicação por baixo do bloco desfocado. */
const LINHA_NOTA = 20;

type Props = {
  dia: DiaDiario;
  /** Hoje (AAAA-MM-DD), na data local. */
  hoje: string;
  eu: Pessoa;
  par: Pessoa | null;
  /** Espaço só para leitura: ninguém escreve. */
  fechado: boolean;
  aoEscrever: (dia: string) => void;
  testID?: string;
};

/** "Hoje · 8 dez", "Ontem · 7 dez" ou "6 dez". */
export function rotuloDia(dia: string, hoje: string): string {
  const n = diasAtras(dia, hoje);
  const curto = formatarDia(dia);
  if (n === 0) return t('diario_hoje', { dia: curto });
  if (n === 1) return t('diario_ontem', { dia: curto });
  return curto;
}

function CartaoDiaBase({ dia, hoje, eu, par, fechado, aoEscrever, testID }: Props) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const eHoje = dia.dia === hoje;
  const escrever = !fechado && podeEscrever(dia.dia, hoje);
  // Hoje tem mais ar e letra maior: é o que se vem cá fazer.
  const entre = eHoje ? esp.l : esp.m;
  const mao = eHoje ? tipo.mao : tipo.maoP;
  const revelado = !!par && dia.parTexto !== null;
  const escondido = !!par && dia.parEscreveu && dia.parTexto === null;
  const chip = revelado && dia.meuTexto ? t('diario_revelado') : escondido || (!!par && eHoje && !revelado) ? t('diario_as_cegas') : null;

  const acao = dia.meuTexto ? t('diario_editar') : t('diario_escrever');
  const textoMao = (texto: string) => <Text style={{ ...mao, color: c.texto }}>{texto}</Text>;
  const nota = (texto: string) => <Text style={{ ...tipo.subtitulo, color: c.suave }}>{texto}</Text>;

  return (
    <Cartao testID={testID}>
      <View style={{ height: d.alt.chip, flexDirection: 'row', alignItems: 'center', gap: esp.s }}>
        <Text style={{ ...(eHoje ? tipo.secao : tipo.cabecalho), color: c.texto }}>{rotuloDia(dia.dia, hoje)}</Text>
        {chip ? <Chip texto={chip} variante={revelado ? 'neutro' : 'destaque'} /> : null}
        <View style={{ flex: 1 }} />
        {escrever ? (
          <AcaoTexto
            titulo={acao}
            rotulo={`${acao}: ${rotuloDia(dia.dia, hoje)}`}
            aoPremir={() => aoEscrever(dia.dia)}
            testID={`acao-${dia.dia}`}
          />
        ) : null}
      </View>

      <Metade nome={t('diario_tu')} inicial={eu.nome} quem="eu" topo={entre}>
        {dia.meuTexto ? textoMao(dia.meuTexto) : nota(escrever ? t('diario_eu_ainda_nao') : t('diario_eu_nao_escreveu'))}
      </Metade>

      {par ? (
        <>
          <View style={{ height: 1, backgroundColor: c.linha, marginTop: entre }} />
          <Metade nome={par.nome} inicial={par.nome} quem="par" topo={entre}>
            {dia.parTexto !== null ? (
              textoMao(dia.parTexto)
            ) : escondido ? (
              <Escondido linha={mao.lineHeight} convite={escrever} texto={escrever ? t('diario_par_escreveu') : t('diario_par_por_revelar')} />
            ) : (
              nota(dia.parApagado ? t('diario_apagado') : escrever ? t('diario_par_ainda_nao') : t('diario_par_nao_escreveu'))
            )}
          </Metade>
        </>
      ) : null}
    </Cartao>
  );
}

/** Avatar + nome numa linha de 24; o conteúdo começa na coluna do nome (24 + 8). */
function Metade({ nome, inicial, quem, topo, children }: { nome: string; inicial: string; quem: 'eu' | 'par'; topo: number; children: ReactNode }) {
  const { c, d } = useTema();
  const { esp } = d;
  return (
    <View style={{ marginTop: topo }}>
      <View style={{ height: d.alt.avatar, flexDirection: 'row', alignItems: 'center', gap: esp.s }}>
        <Avatar nome={inicial} quem={quem} />
        <Text style={{ ...d.tipo.cabecalho, color: c.suave }}>{nome}</Text>
      </View>
      <View style={{ paddingLeft: d.alt.avatar + esp.s, marginTop: esp.xs }}>{children}</View>
    </View>
  );
}

/** Texto do par por revelar: linhas fictícias desfocadas (fora da acessibilidade) + cadeado e explicação. */
function Escondido({ linha, texto, convite }: { linha: number; texto: string; convite: boolean }) {
  const { c, d, escuro } = useTema();
  const { esp } = d;
  const alvo = useRef<ComponentRef<typeof View>>(null);
  const altura = Math.round(linha * 0.4);
  // Ainda dá para escrever: convite no destaque. Já não dá: só uma nota calma.
  const cor = convite ? ajustarParaContraste(c.destaqueTexto, c.cartao) : c.suave;
  return (
    <View>
      <View
        testID="bloco-desfocado"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
        // O desfoque passa um pouco das linhas, para as pontas também ficarem suaves.
        style={{ marginHorizontal: -esp.s, borderRadius: d.raio.icone, overflow: 'hidden' }}
      >
        <BlurTargetView ref={alvo} style={{ paddingHorizontal: esp.s }}>
          {LINHAS_FICTICIAS.map((largura, i) => (
            <View
              key={i}
              testID={`linha-ficticia-${i}`}
              style={{
                width: largura,
                height: altura,
                borderRadius: altura / 2,
                marginVertical: (linha - altura) / 2,
                backgroundColor: c.linhaForte,
              }}
            />
          ))}
        </BlurTargetView>
        <BlurView
          blurTarget={alvo}
          blurMethod="dimezisBlurViewSdk31Plus"
          intensity={24}
          // Sem véu de cor visível no claro (o cartão já é claro); no escuro, um véu escuro discreto.
          tint={escuro ? 'dark' : 'default'}
          style={StyleSheet.absoluteFill}
        />
      </View>
      {/* O cadeado fica centrado na 1.ª linha do texto (caixa da altura da linha), mesmo que o texto quebre. */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: esp.xs, marginTop: esp.s }}>
        <View testID="ic-cadeado-par" style={{ width: d.icone.p, height: LINHA_NOTA, alignItems: 'center', justifyContent: 'center' }}>
          <Icone nome="cadeado" tamanho={d.icone.xp} cor={cor} />
        </View>
        <Text style={{ ...d.tipo.corpoP, lineHeight: LINHA_NOTA, color: cor, flexShrink: 1 }}>{texto}</Text>
      </View>
    </View>
  );
}

/** Memorizado: a lista só volta a desenhar o cartão quando o dia (ou quem/estado) muda. */
export const CartaoDia = memo(CartaoDiaBase);
