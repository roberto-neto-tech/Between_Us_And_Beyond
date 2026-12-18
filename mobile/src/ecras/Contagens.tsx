// Nós → Contagens (só apresentação): os dias que faltam para o que aí vem, com o aniversário automático
// no topo e as que já passaram no fim. A rota app/(tabs)/nos/contagens/index.tsx liga-o à api.
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import type { Contagem } from '../api';
import { Emoji } from '../nos/IconeEspaco';
import { diaCurto, diaPorExtenso } from '../lib/datas';
import { aniversario, ordenarContagens, textoAniversario, textoContagem } from '../objetivos/contagens';
import { t } from '../textos';
import { useTema } from '../tema';
import { AcaoTexto, BarraVoltar, Botao, Cartao, EcraLista, Folha, Titulo, type Secao } from '../ui';
import { ErroGeral } from './comum';
import { Vazio } from './Objetivos';
import { ErroCarregar, Nota } from './Perguntas';

export type PropsContagens = {
  contagens: Contagem[];
  /** AAAA-MM-DD ou null: com data, há sempre a contagem automática do próximo aniversário. */
  inicioRelacao: string | null;
  /** Hoje (AAAA-MM-DD), na data do telemóvel. */
  hoje: string;
  /** Quem sou eu: só apago as contagens que criei. */
  euId: string | null;
  /** Espaço só para leitura: sem criar, editar nem apagar. */
  fechado: boolean;
  aCarregar: boolean;
  erro: string | null;
  aoRecarregar: () => void;
  aoNova: () => void;
  aoEditar: (id: string) => void;
  /** Apaga e atualiza a lista; rejeita se falhar. */
  aoApagar: (id: string) => Promise<void>;
  erroDe: (e: unknown) => string;
  aoVoltar: () => void;
  /** Só para os estados de exemplo (/dev/ecra): a folha de apagar já aberta. */
  apagarInicial?: Contagem;
};

type Item =
  | { tipo: 'aniversario'; chave: string; dia: string; anos: number; dias: number }
  | { tipo: 'proxima'; chave: string; c: Contagem; dia: string; dias: number }
  | { tipo: 'passada'; chave: string; c: Contagem };


export function Contagens(p: PropsContagens) {
  const { c, d } = useTema();
  const [apagar, setApagar] = useState<Contagem | null>(p.apagarInicial ?? null);
  const [aApagar, setAApagar] = useState(false);
  const [erroApagar, setErroApagar] = useState<string | null>(null);
  const ocupado = useRef(false);

  const secoes = useMemo<Secao<Item>[]>(() => {
    const { proximas, passadas } = ordenarContagens(p.contagens, p.hoje);
    const anos = aniversario(p.inicioRelacao, p.hoje);
    const porChegar: Item[] = [
      // O aniversário fica sempre no topo.
      ...(anos ? [{ tipo: 'aniversario' as const, chave: 'aniversario', ...anos }] : []),
      ...proximas.map((x) => ({ tipo: 'proxima' as const, chave: x.c.id, ...x })),
    ];
    return [
      { chave: 'proximas', titulo: null, dados: porChegar },
      { chave: 'passadas', titulo: t('contagens_passadas'), dados: passadas.map((x): Item => ({ tipo: 'passada', chave: x.id, c: x })) },
    ].filter((s) => s.dados.length > 0);
  }, [p.contagens, p.inicioRelacao, p.hoje]);

  const confirmarApagar = async () => {
    if (ocupado.current || !apagar) return;
    ocupado.current = true;
    setAApagar(true);
    setErroApagar(null);
    try {
      await p.aoApagar(apagar.id);
      setApagar(null);
    } catch (e) {
      setErroApagar(p.erroDe(e));
    } finally {
      ocupado.current = false;
      setAApagar(false);
    }
  };

  const item = (it: Item) => {
    if (it.tipo === 'aniversario') {
      return (
        <Cartao estilo={{ borderColor: c.linhaForte }} testID="contagem-aniversario">
          <View style={{ gap: d.esp.xs }}>
            <Text style={{ ...d.tipo.secao, color: c.texto }}>{textoAniversario(it)}</Text>
            <Text style={{ ...d.tipo.subtitulo, color: c.suave }}>{t('contagens_aniversario_meta', { data: diaPorExtenso(it.dia) })}</Text>
          </View>
        </Cartao>
      );
    }
    const { c: ct } = it;
    const editar = p.fechado ? null : (
      <AcaoTexto titulo={t('objetivos_editar')} rotulo={t('objetivos_editar_rotulo', { titulo: ct.titulo })} aoPremir={() => p.aoEditar(ct.id)} testID={`editar-${ct.id}`} />
    );
    // O emoji escolhido antes do título (numa caixa "av-…": é conteúdo do casal, não um ícone da app);
    // assim fica sempre junto dele, mesmo quando o título ocupa duas linhas.
    const titulo = (estilo: object, linha: number) => (
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: d.esp.s }}>
        {ct.emoji ? (
          <View testID={`av-emoji-${ct.id}`} style={{ height: linha, alignItems: 'center', justifyContent: 'center' }}>
            <Emoji emoji={ct.emoji} tamanho={d.tipo.secao.fontSize} cor={c.texto} />
          </View>
        ) : null}
        <Text style={{ ...estilo, lineHeight: linha, color: c.texto, flexShrink: 1 }}>{ct.titulo}</Text>
      </View>
    );
    const meu = ct.autorId === p.euId;
    return (
      <Cartao testID={`contagem-${ct.id}`}>
        {/* As ações numa coluna só delas: o alvo de toque (44) nunca fica por cima do texto. */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: d.esp.m }}>
          {it.tipo === 'proxima' ? (
            <View accessible accessibilityLabel={`${textoContagem(it.dias)}: ${ct.titulo}`} style={{ flex: 1, gap: d.esp.xs }}>
              <Text style={{ ...d.tipo.secao, lineHeight: d.alt.chip, color: c.texto }}>{textoContagem(it.dias)}</Text>
              {titulo(d.tipo.corpo, 20)}
              <Text style={{ ...d.tipo.subtitulo, color: c.suave }}>
                {ct.anual ? `${diaPorExtenso(it.dia)} · ${t('contagens_anual')}` : diaPorExtenso(it.dia)}
              </Text>
            </View>
          ) : (
            <View style={{ flex: 1, gap: d.esp.xs }}>
              {titulo(d.tipo.secao, d.alt.chip)}
              <Text style={{ ...d.tipo.subtitulo, color: c.suave }}>{t('contagens_foi', { data: diaCurto(ct.dia, p.hoje) })}</Text>
            </View>
          )}
          {editar}
          {it.tipo === 'passada' && meu && !p.fechado ? (
            <AcaoTexto
              titulo={t('perguntas_apagar')}
              rotulo={t('contagens_apagar_rotulo', { titulo: ct.titulo })}
              variante="perigo"
              aoPremir={() => {
                setErroApagar(null);
                setApagar(ct);
              }}
              testID={`apagar-${ct.id}`}
            />
          ) : null}
        </View>
      </Cartao>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <EcraLista<Item>
        secoes={secoes}
        chave={(it) => it.chave}
        item={item}
        topo={
          <>
            <BarraVoltar
              rotuloVoltar={t('nos_voltar')}
              aoVoltar={p.aoVoltar}
              titulo={t('nos_titulo')}
              acoes={p.fechado ? [] : [{ icone: 'mais', rotulo: t('contagens_nova'), aoPremir: p.aoNova }]}
            />
            <Titulo titulo={t('contagens_titulo')} subtitulo={t('contagens_subtitulo')} />
            {p.erro ? <ErroCarregar texto={p.erro} aoTentar={p.aoRecarregar} /> : null}
          </>
        }
        vazio={
          p.aCarregar ? (
            <ActivityIndicator color={c.suave} style={{ paddingVertical: d.esp.xxl }} />
          ) : p.erro ? null : p.fechado ? (
            <Nota texto={t('contagens_vazio_fechado')} />
          ) : (
            <Vazio icone="calendario" titulo={t('contagens_vazio_titulo')} texto={t('contagens_vazio_texto')} botao={t('contagens_vazio_botao')} aoNovo={p.aoNova} />
          )
        }
      />
      <Folha
        visivel={apagar !== null}
        aoFechar={() => setApagar(null)}
        icone="lixo"
        titulo={t('contagens_apagar_pergunta')}
        texto={t('objetivos_apagar_texto')}
        testID="folha-apagar"
      >
        <ErroGeral texto={erroApagar} />
        <Botao titulo={t('objetivos_apagar_sim')} variante="perigo" aoPremir={() => void confirmarApagar()} aCarregar={aApagar} testID="confirmar-apagar" />
        <Botao titulo={t('objetivos_cancelar')} variante="neutro" aoPremir={() => setApagar(null)} desativado={aApagar} />
      </Folha>
    </View>
  );
}
