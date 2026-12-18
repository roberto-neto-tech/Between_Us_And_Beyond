// Nós → Perguntas → um baralho (só apresentação): as perguntas com o estado de cada uma.
// "As nossas" deixa criar e apagar (só as minhas, enquanto ninguém respondeu); "Respondidas" mostra
// todas as que têm a minha resposta, também as que já saíram do catálogo.
import { useMemo, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import type { Pergunta, RespostaPergunta } from '../api';
import { formatarDia } from '../lib/datas';
import { estadoDe, inicioDe, perguntasDoBaralho, respondidas, type EstadoPergunta, type ListaPerguntas } from '../perguntas/estado';
import { t } from '../textos';
import { useTema } from '../tema';
import { Avatar, BarraVoltar, Botao, BotaoIcone, Campo, Cartao, EcraLista, Folha, IconeCaixa, Titulo, type Secao } from '../ui';
import { ErroGeral } from './comum';
import { ErroCarregar, LinhaEstado, Nota, nomeDaLista, textoDoEstado } from './Perguntas';

/** Máximo de caracteres de uma pergunta nossa (o servidor recusa mais, depois de aparar). */
export const MAX_PERGUNTA = 200;

type Pessoa = { nome: string };

export type PropsBaralho = {
  lista: ListaPerguntas;
  perguntas: Pergunta[];
  respostas: Map<string, RespostaPergunta>;
  /** Hoje (AAAA-MM-DD), na data do telemóvel. */
  hoje: string;
  eu: Pessoa & { userId: string | null };
  par: Pessoa | null;
  /** Espaço só para leitura: não se cria nem se apaga. */
  fechado: boolean;
  aCarregar: boolean;
  erro: string | null;
  aoRecarregar: () => void;
  aoAbrir: (id: string) => void;
  /** Cria uma pergunta nossa; rejeita se falhar (a folha mostra o erro e fica aberta). */
  aoCriar: (texto: string) => Promise<void>;
  /** Apaga uma pergunta nossa; rejeita se falhar. */
  aoApagar: (id: string) => Promise<void>;
  erroDe: (e: unknown) => string;
  aoVoltar: () => void;
  /** Só para os estados de exemplo (/dev/ecra): a folha de criar já aberta, com texto. */
  criarInicial?: string;
};

type Item = {
  id: string;
  texto: string;
  estado: EstadoPergunta;
  /** "5 dez", nas perguntas de outros dias. */
  dia: string | null;
  minha: string | null;
  parResposta: string | null;
  podeApagar: boolean;
};

export function Baralho(p: PropsBaralho) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const nossas = p.lista === 'nossas';
  const [criar, setCriar] = useState(p.criarInicial !== undefined);
  const [aApagarId, setAApagarId] = useState<string | null>(null);

  const itens = useMemo<Item[]>(() => {
    if (p.lista === 'respondidas') {
      return respondidas(p.respostas).map((r) => ({
        id: r.perguntaId,
        texto: r.pergunta,
        estado: estadoDe(r),
        dia: null,
        minha: r.minha,
        parResposta: r.parResposta,
        podeApagar: false,
      }));
    }
    return perguntasDoBaralho(p.lista, p.perguntas, p.hoje).map((q) => {
      const r = p.respostas.get(q.id);
      return {
        id: q.id,
        texto: q.texto,
        estado: estadoDe(r),
        dia: q.baralho === 'hoje' && q.publicarEm ? formatarDia(q.publicarEm) : null,
        minha: r?.minha ?? null,
        parResposta: r?.parResposta ?? null,
        // Só quem a criou, e só enquanto ninguém respondeu (o servidor confirma).
        podeApagar: nossas && !p.fechado && !!p.eu.userId && q.autorId === p.eu.userId && !r,
      };
    });
  }, [p.lista, p.perguntas, p.respostas, p.hoje, p.fechado, p.eu.userId, nossas]);
  const secoes = useMemo<Secao<Item>[]>(() => (itens.length > 0 ? [{ chave: 'todas', titulo: null, dados: itens }] : []), [itens]);
  const podeCriar = nossas && !p.fechado;
  const aApagar = itens.find((i) => i.id === aApagarId) ?? null;

  const item = (i: Item) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.m }}>
      <View style={{ flex: 1 }}>
        <Cartao aoPremir={() => p.aoAbrir(i.id)} rotulo={`${i.texto} ${textoDoEstado(i.estado, p.par, !p.fechado)}`} testID={`pergunta-${i.id}`}>
          <View style={{ gap: esp.m }}>
            <View style={{ gap: esp.xs }}>
              {i.dia ? <Text style={{ ...tipo.meta, color: c.suave }}>{i.dia}</Text> : null}
              <Text style={{ ...tipo.secao, color: c.texto }}>{i.texto}</Text>
            </View>
            <LinhaEstado estado={i.estado} par={p.par} podeResponder={!p.fechado} />
            {i.estado === 'reveladas' && i.minha !== null && i.parResposta !== null ? (
              <View style={{ gap: esp.s }}>
                <Inicio nome={p.eu.nome} quem="eu" texto={i.minha} />
                <Inicio nome={p.par?.nome ?? ''} quem="par" texto={i.parResposta} />
              </View>
            ) : null}
          </View>
        </Cartao>
      </View>
      {i.podeApagar ? (
        <BotaoIcone
          icone="lixo"
          rotulo={t('perguntas_apagar_rotulo', { texto: i.texto })}
          variante="suave"
          aoPremir={() => setAApagarId(i.id)}
          testID={`ic-apagar-${i.id}`}
        />
      ) : null}
    </View>
  );

  const vazio =
    p.lista === 'respondidas' ? (
      <Nota texto={t('perguntas_respondidas_vazio')} />
    ) : nossas ? (
      <NossasVazio aoCriar={podeCriar ? () => setCriar(true) : undefined} />
    ) : (
      <Nota texto={t(p.lista === 'hoje' ? 'perguntas_outros_dias_vazio' : 'perguntas_baralho_vazio')} />
    );

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <EcraLista<Item>
        secoes={secoes}
        chave={(i) => i.id}
        item={item}
        topo={
          <>
            <BarraVoltar
              rotuloVoltar={t('perguntas_voltar')}
              aoVoltar={p.aoVoltar}
              titulo={t('perguntas_curto')}
              acoes={podeCriar ? [{ icone: 'mais', rotulo: t('perguntas_criar'), aoPremir: () => setCriar(true) }] : []}
            />
            <Titulo titulo={nomeDaLista(p.lista)} />
            {p.erro ? <ErroCarregar texto={p.erro} aoTentar={p.aoRecarregar} /> : null}
          </>
        }
        vazio={p.aCarregar ? <ActivityIndicator color={c.suave} style={{ paddingVertical: esp.xxl }} /> : p.erro ? null : vazio}
      />
      <FolhaCriar visivel={criar} inicial={p.criarInicial} aoFechar={() => setCriar(false)} aoCriar={p.aoCriar} erroDe={p.erroDe} />
      <FolhaApagar texto={aApagar?.texto ?? null} aoFechar={() => setAApagarId(null)} aoApagar={() => p.aoApagar(aApagarId ?? '')} erroDe={p.erroDe} />
    </View>
  );
}

/** O início de uma resposta revelada, na letra manuscrita, ao lado de quem a escreveu. */
function Inicio({ nome, quem, texto }: { nome: string; quem: 'eu' | 'par'; texto: string }) {
  const { c, d } = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: d.esp.s }}>
      <Avatar nome={nome || '?'} quem={quem} />
      <Text style={{ ...d.tipo.maoP, color: c.texto, flex: 1 }}>{inicioDe(texto)}</Text>
    </View>
  );
}

/** Ainda sem perguntas nossas: convite curto e o atalho para a primeira. */
function NossasVazio({ aoCriar }: { aoCriar?: () => void }) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  if (!aoCriar) return <Nota texto={t('perguntas_nossas_fechado')} />;
  return (
    <View testID="nossas-vazio" style={{ alignItems: 'center', paddingTop: esp.xxl, gap: esp.l }}>
      <IconeCaixa nome="pergunta" tamanho="g" testID="ic-nossas-vazio" />
      <View style={{ gap: esp.s, alignItems: 'center' }}>
        <Text accessibilityRole="header" style={{ ...tipo.secao, color: c.texto, textAlign: 'center' }}>
          {t('perguntas_nossas_vazio_titulo')}
        </Text>
        <Text style={{ ...tipo.paragrafo, color: c.suave, textAlign: 'center', maxWidth: d.largura.texto }}>{t('perguntas_nossas_vazio_texto')}</Text>
      </View>
      <View style={{ alignSelf: 'stretch', paddingTop: esp.s }}>
        <Botao titulo={t('perguntas_criar')} icone="mais" variante="secundario" aoPremir={aoCriar} testID="primeira-pergunta" />
      </View>
    </View>
  );
}

type PropsCriar = { visivel: boolean; inicial?: string; aoFechar: () => void; aoCriar: (texto: string) => Promise<void>; erroDe: (e: unknown) => string };

/** Folha para escrever uma pergunta nossa (até 200 caracteres, com contador). */
function FolhaCriar({ visivel, inicial, aoFechar, aoCriar, erroDe }: PropsCriar) {
  const { c, d } = useTema();
  const [texto, setTexto] = useState(inicial ?? '');
  const [erro, setErro] = useState<string | null>(null);
  const [aGravar, setAGravar] = useState(false);
  // Ao abrir, começa sempre em branco.
  const [aberta, setAberta] = useState(visivel);
  if (visivel !== aberta) {
    setAberta(visivel);
    if (visivel) {
      setTexto('');
      setErro(null);
    }
  }

  const guardar = async () => {
    if (aGravar) return;
    setAGravar(true);
    setErro(null);
    try {
      await aoCriar(texto.trim());
      aoFechar();
    } catch (e) {
      setErro(erroDe(e));
    } finally {
      setAGravar(false);
    }
  };

  const n = texto.length;
  return (
    <Folha
      visivel={visivel}
      aoFechar={() => {
        if (!aGravar) aoFechar();
      }}
      icone="pergunta"
      titulo={t('perguntas_criar_titulo')}
      texto={t('perguntas_criar_texto')}
      testID="folha-criar"
    >
      <Campo
        rotulo={t('perguntas_criar_campo')}
        semRotulo
        variante="longo"
        valor={texto}
        aoMudar={(s) => {
          setTexto(s);
          setErro(null);
        }}
        placeholder={t('perguntas_criar_exemplo')}
        maxLength={MAX_PERGUNTA}
        autoFocus={inicial === undefined}
        autoCapitalize="sentences"
        testID="campo-pergunta"
      />
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: d.esp.m, marginBottom: d.esp.s }}>
        <Text accessibilityLiveRegion="polite" style={{ ...d.tipo.ajuda, color: c.perigo, flex: 1 }}>
          {erro ?? ''}
        </Text>
        <Text style={{ ...d.tipo.ajuda, color: n >= MAX_PERGUNTA ? c.perigo : c.suave, fontVariant: ['tabular-nums'] }} testID="contador">
          {t('diario_contador', { n, max: MAX_PERGUNTA })}
        </Text>
      </View>
      <Botao titulo={t('perguntas_guardar')} aoPremir={() => void guardar()} aCarregar={aGravar} desativado={!texto.trim()} testID="guardar-pergunta" />
      <Botao titulo={t('perguntas_cancelar')} variante="neutro" aoPremir={aoFechar} desativado={aGravar} />
    </Folha>
  );
}

type PropsApagar = { texto: string | null; aoFechar: () => void; aoApagar: () => Promise<void>; erroDe: (e: unknown) => string };

/** Confirmação de apagar, no próprio ecrã. Aberta enquanto houver `texto` (a pergunta a apagar). */
function FolhaApagar({ texto, aoFechar, aoApagar, erroDe }: PropsApagar) {
  const [aApagar, setAApagar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  // Enquanto a folha desce, continua a mostrar a pergunta que lá estava; ao abrir, começa sem erro.
  const [mostrado, setMostrado] = useState(texto);
  const [aberta, setAberta] = useState(texto !== null);
  if ((texto !== null) !== aberta) {
    setAberta(texto !== null);
    if (texto !== null) {
      setMostrado(texto);
      setErro(null);
    }
  }

  const apagar = async () => {
    if (aApagar) return;
    setAApagar(true);
    setErro(null);
    try {
      await aoApagar();
      aoFechar();
    } catch (e) {
      setErro(erroDe(e));
    } finally {
      setAApagar(false);
    }
  };

  return (
    <Folha
      visivel={texto !== null}
      aoFechar={() => {
        if (!aApagar) aoFechar();
      }}
      icone="lixo"
      titulo={t('perguntas_apagar_pergunta')}
      texto={mostrado ? `«${mostrado}»\n${t('perguntas_apagar_texto')}` : t('perguntas_apagar_texto')}
      testID="folha-apagar"
    >
      <Botao titulo={t('perguntas_apagar')} variante="perigo" aCarregar={aApagar} aoPremir={() => void apagar()} testID="confirmar-apagar" />
      <Botao titulo={t('perguntas_cancelar')} variante="neutro" desativado={aApagar} aoPremir={aoFechar} />
      <ErroGeral texto={erro} />
    </Folha>
  );
}
