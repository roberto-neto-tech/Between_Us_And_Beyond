// Nós → Objetivos (só apresentação): o que querem fazer os dois, por cumprir e cumpridos, com filtro
// por categoria. A rota app/(tabs)/nos/objetivos/index.tsx liga-o à api.
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import type { CategoriaObjetivo, Objetivo } from '../api';
import { diaCurto } from '../lib/datas';
import { CATEGORIAS } from '../objetivos/validar';
import { t } from '../textos';
import { useTema } from '../tema';
import { AcaoTexto, BarraVoltar, Botao, BotaoIcone, Cartao, Chip, EcraLista, Folha, IconeCaixa, Sugestoes, Titulo, type Secao } from '../ui';
import { ErroCarregar, Nota } from './Perguntas';

export type PropsObjetivos = {
  /** Como vêm da api: do mais recente para o mais antigo. */
  objetivos: Objetivo[];
  /** Hoje (AAAA-MM-DD), na data do telemóvel. */
  hoje: string;
  /** O nome de quem cumpriu (null: já saiu do espaço). */
  nomeDe: (userId: string | null) => string | null;
  /** Espaço só para leitura: sem criar, editar nem marcar. */
  fechado: boolean;
  aCarregar: boolean;
  erro: string | null;
  aoRecarregar: () => void;
  aoNovo: () => void;
  aoEditar: (id: string) => void;
  /** Marca (ou desmarca) e atualiza a lista; rejeita se falhar. */
  aoMarcar: (o: Objetivo, cumprido: boolean) => Promise<void>;
  /** "Guardar como momento" na folha de um objetivo acabado de cumprir. */
  aoGuardarMomento: (o: Objetivo) => void;
  erroDe: (e: unknown) => string;
  aoVoltar: () => void;
  /** Só para os estados de exemplo (/dev/ecra): o filtro já escolhido e a folha já aberta. */
  filtroInicial?: CategoriaObjetivo;
  folhaInicial?: Objetivo;
};

/** Nome de uma categoria de objetivos. */
export function nomeDaCategoria(c: CategoriaObjetivo): string {
  return t(`objetivos_c_${c}`);
}

/** O dia (AAAA-MM-DD, na data do telemóvel) de um instante ISO. */
function diaDe(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function Objetivos(p: PropsObjetivos) {
  const { c, d } = useTema();
  const [filtro, setFiltro] = useState<CategoriaObjetivo | null>(p.filtroInicial ?? null);
  const [folha, setFolha] = useState<Objetivo | null>(p.folhaInicial ?? null);
  const [erroEm, setErroEm] = useState<{ id: string; texto: string } | null>(null);
  // Posto antes de qualquer await: um duplo toque não marca duas vezes.
  const ocupado = useRef(false);

  const total = p.objetivos.length;
  const feitos = p.objetivos.filter((o) => o.cumpridoEm !== null).length;
  const secoes = useMemo<Secao<Objetivo>[]>(() => {
    const visiveis = filtro ? p.objetivos.filter((o) => o.categoria === filtro) : p.objetivos;
    const porCumprir = visiveis.filter((o) => o.cumpridoEm === null);
    // Os cumpridos, do mais recente para o mais antigo.
    const cumpridos = visiveis.filter((o) => o.cumpridoEm !== null).sort((a, b) => (b.cumpridoEm ?? '').localeCompare(a.cumpridoEm ?? ''));
    return [
      { chave: 'por-cumprir', titulo: t('objetivos_por_cumprir'), dados: porCumprir },
      { chave: 'cumpridos', titulo: t('objetivos_cumpridos'), dados: cumpridos },
    ].filter((s) => s.dados.length > 0);
  }, [p.objetivos, filtro]);

  const marcar = async (o: Objetivo) => {
    if (ocupado.current) return;
    ocupado.current = true;
    setErroEm(null);
    const cumprir = o.cumpridoEm === null;
    try {
      await p.aoMarcar(o, cumprir);
      // Desmarcar não pergunta nada.
      if (cumprir) setFolha(o);
    } catch (e) {
      setErroEm({ id: o.id, texto: p.erroDe(e) });
    } finally {
      ocupado.current = false;
    }
  };

  const item = (o: Objetivo) => {
    const feito = o.cumpridoEm !== null;
    const quem = feito ? p.nomeDe(o.cumpridoPor) : null;
    const meta = feito
      ? quem
        ? t('objetivos_cumprido_por', { nome: quem, data: diaCurto(diaDe(o.cumpridoEm!), p.hoje) })
        : t('objetivos_cumprido_em', { data: diaCurto(diaDe(o.cumpridoEm!), p.hoje) })
      : o.dataAlvo
        ? t('objetivos_ate', { data: diaCurto(o.dataAlvo, p.hoje) })
        : null;
    return (
      <Cartao testID={`objetivo-${o.id}`}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: d.esp.m }}>
          {p.fechado ? null : (
            <BotaoIcone
              icone="visto"
              variante={feito ? 'destaque' : 'suave'}
              rotulo={t(feito ? 'objetivos_desmarcar' : 'objetivos_marcar', { titulo: o.titulo })}
              aoPremir={() => void marcar(o)}
              testID={`ic-marcar-${o.id}`}
            />
          )}
          <View style={{ flex: 1, gap: d.esp.s }}>
            <Text style={{ ...d.tipo.secao, lineHeight: d.alt.chip, color: c.texto }}>{o.titulo}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: d.esp.s, rowGap: d.esp.xs }}>
              <Chip texto={nomeDaCategoria(o.categoria)} variante={feito ? 'neutro' : 'destaque'} />
              {meta ? <Text style={{ ...d.tipo.meta, color: c.suave }}>{meta}</Text> : null}
            </View>
            {o.nota ? <Text style={{ ...d.tipo.ajuda, color: c.suave }}>{o.nota}</Text> : null}
            {erroEm?.id === o.id ? (
              <Text accessibilityLiveRegion="polite" style={{ ...d.tipo.ajuda, color: c.perigo }}>
                {erroEm.texto}
              </Text>
            ) : null}
          </View>
          {/* Numa coluna só dele: o alvo de toque (44) nunca fica por cima do texto. */}
          {p.fechado ? null : (
            <AcaoTexto titulo={t('objetivos_editar')} rotulo={t('objetivos_editar_rotulo', { titulo: o.titulo })} aoPremir={() => p.aoEditar(o.id)} testID={`editar-${o.id}`} />
          )}
        </View>
      </Cartao>
    );
  };

  const todos = t('objetivos_todos');
  const nomes = CATEGORIAS.map(nomeDaCategoria);
  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <EcraLista<Objetivo>
        secoes={secoes}
        chave={(o) => o.id}
        item={item}
        topo={
          <>
            <BarraVoltar
              rotuloVoltar={t('nos_voltar')}
              aoVoltar={p.aoVoltar}
              titulo={t('nos_titulo')}
              acoes={p.fechado ? [] : [{ icone: 'mais', rotulo: t('objetivos_novo'), aoPremir: p.aoNovo }]}
            />
            <Titulo titulo={t('objetivos_titulo')} subtitulo={total > 0 ? t('nos_objetivos_cumpridos', { feitos, total }) : t('objetivos_subtitulo')} />
            {p.erro ? <ErroCarregar texto={p.erro} aoTentar={p.aoRecarregar} /> : null}
            {total > 0 ? (
              <Sugestoes
                rotulo={t('objetivos_filtro')}
                opcoes={[todos, ...nomes]}
                valor={filtro ? nomeDaCategoria(filtro) : todos}
                // Tocar na categoria escolhida volta a mostrar todos.
                aoEscolher={(v) => setFiltro(v === null || v === todos ? null : (CATEGORIAS[nomes.indexOf(v)] ?? null))}
                testID="filtro-objetivos"
              />
            ) : null}
          </>
        }
        vazio={
          total > 0 ? (
            <Nota texto={t('objetivos_filtro_vazio')} />
          ) : p.aCarregar ? (
            <ActivityIndicator color={c.suave} style={{ paddingVertical: d.esp.xxl }} />
          ) : p.erro ? null : p.fechado ? (
            <Nota texto={t('objetivos_vazio_fechado')} />
          ) : (
            <Vazio icone="bandeira" titulo={t('objetivos_vazio_titulo')} texto={t('objetivos_vazio_texto')} botao={t('objetivos_vazio_botao')} aoNovo={p.aoNovo} />
          )
        }
      />
      <Folha
        visivel={folha !== null}
        aoFechar={() => setFolha(null)}
        icone="coracao"
        titulo={t('objetivos_folha_titulo')}
        texto={folha ? t('objetivos_folha_texto', { titulo: folha.titulo }) : undefined}
        testID="folha-cumprido"
      >
        <Botao
          titulo={t('objetivos_folha_sim')}
          aoPremir={() => {
            const o = folha;
            setFolha(null);
            if (o) p.aoGuardarMomento(o);
          }}
          testID="guardar-como-momento"
        />
        <Botao titulo={t('objetivos_folha_nao')} variante="neutro" aoPremir={() => setFolha(null)} />
      </Folha>
    </View>
  );
}

/** Lista ainda vazia: ícone, convite curto e o atalho para o primeiro. */
export function Vazio({ icone, titulo, texto, botao, aoNovo }: { icone: 'bandeira' | 'calendario' | 'envelope'; titulo: string; texto: string; botao: string; aoNovo: () => void }) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  return (
    <View testID="lista-vazia" style={{ alignItems: 'center', paddingTop: esp.xxl, gap: esp.l }}>
      <IconeCaixa nome={icone} tamanho="g" testID="ic-lista-vazia" />
      <View style={{ gap: esp.s, alignItems: 'center' }}>
        <Text accessibilityRole="header" style={{ ...tipo.secao, color: c.texto, textAlign: 'center' }}>
          {titulo}
        </Text>
        <Text style={{ ...tipo.paragrafo, color: c.suave, textAlign: 'center', maxWidth: d.largura.texto }}>{texto}</Text>
      </View>
      <View style={{ alignSelf: 'stretch', paddingTop: esp.s }}>
        <Botao titulo={botao} icone="mais" variante="secundario" aoPremir={aoNovo} testID="primeiro" />
      </View>
    </View>
  );
}
