// Nós → Perguntas às cegas (só apresentação): a pergunta de hoje e os baralhos, cada um com as contas.
// A rota app/(tabs)/nos/perguntas/index.tsx liga-o ao usePerguntas.
import { ActivityIndicator, Text, View } from 'react-native';
import type { Pergunta, RespostaPergunta } from '../api';
import { estadoDe, ORDEM_BARALHOS, perguntaDeHoje, respondidas, resumoBaralho, type EstadoPergunta, type ListaPerguntas } from '../perguntas/estado';
import { t } from '../textos';
import { ajustarParaContraste, useTema } from '../tema';
import { BarraVoltar, Botao, Cartao, Chip, Ecra, Icone, Titulo } from '../ui';

type Pessoa = { nome: string };

export type PropsPerguntas = {
  /** Como vêm do servidor; o ecrã só mostra as que já se veem em `hoje`. */
  perguntas: Pergunta[];
  respostas: Map<string, RespostaPergunta>;
  /** Hoje (AAAA-MM-DD), na data do telemóvel. */
  hoje: string;
  par: Pessoa | null;
  /** Espaço só para leitura. */
  fechado: boolean;
  aCarregar: boolean;
  erro: string | null;
  aoRecarregar: () => void;
  aoAbrirPergunta: (id: string) => void;
  aoAbrirBaralho: (lista: ListaPerguntas) => void;
  aoVoltar: () => void;
};

/** Nome de cada lista de perguntas (os baralhos e "Respondidas"). */
export function nomeDaLista(lista: ListaPerguntas): string {
  return t(`perguntas_b_${lista}`);
}

export function Perguntas(p: PropsPerguntas) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const deHoje = perguntaDeHoje(p.perguntas, p.hoje);

  const linhas: { lista: ListaPerguntas; resumo: string; ponto: boolean }[] = [];
  for (const b of ORDEM_BARALHOS) {
    const r = resumoBaralho(b, p.perguntas, p.respostas, p.hoje);
    // As nossas aparecem sempre (é aqui que se criam), menos num espaço fechado sem nenhuma.
    if (r.total === 0 && (b !== 'nossas' || p.fechado)) continue;
    linhas.push({
      lista: b,
      resumo: r.total === 0 ? t('perguntas_nossas_convite') : t('perguntas_resumo', { n: r.respondidasPelosDois, m: r.total }),
      // Num espaço fechado já não se responde: nada chama a atenção.
      ponto: r.parEsperaPorMim && !p.fechado,
    });
  }
  const minhas = respondidas(p.respostas).length;
  if (minhas > 0) linhas.push({ lista: 'respondidas', resumo: t('perguntas_respondidas_n', { n: minhas }), ponto: false });

  const semDados = p.perguntas.length === 0 && p.respostas.size === 0;
  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra>
        <BarraVoltar rotuloVoltar={t('nos_voltar')} aoVoltar={p.aoVoltar} titulo={t('nos_titulo')} />
        <Titulo titulo={t('perguntas_titulo')} subtitulo={t('perguntas_subtitulo')} />
        {p.erro ? <ErroCarregar texto={p.erro} aoTentar={p.aoRecarregar} /> : null}
        {semDados && p.aCarregar ? <ActivityIndicator color={c.suave} style={{ paddingVertical: esp.xxl }} /> : null}

        {deHoje ? (
          <Cartao
            aoPremir={() => p.aoAbrirPergunta(deHoje.id)}
            rotulo={`${t('perguntas_hoje')}: ${deHoje.texto} ${textoDoEstado(estadoDe(p.respostas.get(deHoje.id)), p.par, !p.fechado)}`}
            estilo={{ borderColor: c.linhaForte }}
            testID="pergunta-hoje"
          >
            <View style={{ gap: esp.m }}>
              <Chip texto={t('perguntas_hoje')} />
              <Text style={{ ...tipo.tituloM, color: c.texto }}>{deHoje.texto}</Text>
              <LinhaEstado estado={estadoDe(p.respostas.get(deHoje.id))} par={p.par} podeResponder={!p.fechado} />
            </View>
          </Cartao>
        ) : null}

        {linhas.length > 0 ? (
          <View style={{ gap: esp.s }}>
            {linhas.map((l) => {
              const nome = nomeDaLista(l.lista);
              const aviso = l.ponto && p.par ? ` ${t('perguntas_ponto', { par: p.par.nome })}` : '';
              return (
                <Cartao key={l.lista} aoPremir={() => p.aoAbrirBaralho(l.lista)} rotulo={`${nome}: ${l.resumo}.${aviso}`} testID={`baralho-${l.lista}`}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.m }}>
                    <View style={{ flex: 1, gap: esp.xs }}>
                      <Text style={{ ...tipo.secao, color: c.texto }}>{nome}</Text>
                      <Text style={{ ...tipo.subtitulo, color: c.suave }}>{l.resumo}</Text>
                    </View>
                    {l.ponto ? (
                      <View
                        testID={`ponto-${l.lista}`}
                        style={{ width: esp.s, height: esp.s, borderRadius: esp.s / 2, backgroundColor: ajustarParaContraste(c.destaqueTexto, c.cartao) }}
                      />
                    ) : null}
                    <Icone nome="seta" tamanho={d.icone.p} cor={c.suave} />
                  </View>
                </Cartao>
              );
            })}
          </View>
        ) : null}

        {semDados && !p.aCarregar && !p.erro ? <Nota texto={t('perguntas_vazio')} /> : null}
      </Ecra>
    </View>
  );
}

/** O estado de uma pergunta por palavras. Sem poder responder (espaço fechado), não convida a responder. */
export function textoDoEstado(estado: EstadoPergunta, par: Pessoa | null, podeResponder = true): string {
  if (estado === 'reveladas') return t('perguntas_reveladas');
  if (estado === 'par_respondeu' && par) return t(podeResponder ? 'perguntas_par_respondeu' : 'perguntas_par_respondeu_fechado', { par: par.nome });
  if (estado === 'a_espera') return par ? t('perguntas_a_espera', { par: par.nome }) : t('perguntas_a_espera_sem_par');
  return t('perguntas_por_responder');
}

/** O estado de uma pergunta numa linha: calmo, menos quando o par espera por mim e eu posso responder (destaque). */
export function LinhaEstado({ estado, par, podeResponder = true }: { estado: EstadoPergunta; par: Pessoa | null; podeResponder?: boolean }) {
  const { c, d } = useTema();
  const texto = textoDoEstado(estado, par, podeResponder);
  if (estado === 'reveladas') return <Chip texto={texto} variante="neutro" testID="chip-reveladas" />;
  if (estado === 'par_respondeu' && par && podeResponder) {
    const cor = ajustarParaContraste(c.destaqueTexto, c.cartao);
    return (
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: d.esp.xs }}>
        <View testID="ic-cadeado-estado" style={{ width: d.icone.p, height: d.tipo.nota.lineHeight, alignItems: 'center', justifyContent: 'center' }}>
          <Icone nome="cadeado" tamanho={d.icone.xp} cor={cor} />
        </View>
        <Text style={{ ...d.tipo.nota, color: cor, flexShrink: 1 }}>{texto}</Text>
      </View>
    );
  }
  return <Text style={{ ...d.tipo.nota, color: c.suave }}>{texto}</Text>;
}

/** Texto calmo ao centro (listas vazias, pergunta que já não existe). */
export function Nota({ texto }: { texto: string }) {
  const { c, d } = useTema();
  return (
    <View>
      <Text style={{ ...d.tipo.paragrafo, color: c.suave, textAlign: 'center', maxWidth: d.largura.texto, alignSelf: 'center', paddingVertical: d.esp.xl }}>
        {texto}
      </Text>
    </View>
  );
}

/** Não deu para carregar: o que fazer e "Tentar outra vez". */
export function ErroCarregar({ texto, aoTentar }: { texto: string; aoTentar: () => void }) {
  const { c, d } = useTema();
  return (
    <Cartao testID="erro-perguntas">
      <View style={{ gap: d.esp.m }}>
        <Text accessibilityLiveRegion="polite" style={{ ...d.tipo.paragrafo, color: c.perigo }}>
          {texto}
        </Text>
        <Botao titulo={t('tentarOutraVez')} variante="neutro" aoPremir={aoTentar} />
      </View>
    </Cartao>
  );
}
