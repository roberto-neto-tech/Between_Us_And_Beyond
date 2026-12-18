// Nós → Perguntas → uma pergunta (só apresentação): a pergunta em destaque, a minha resposta (na letra
// manuscrita) e a do par, que só aparece depois de eu guardar a minha: até lá, um `TextoEscondido`.
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Text, useWindowDimensions, View } from 'react-native';
import { t } from '../textos';
import { useTema } from '../tema';
import { AcaoTexto, Avatar, BarraVoltar, Botao, Campo, Cartao, Chip, Ecra, TextoEscondido } from '../ui';
import { ErroCarregar, Nota } from './Perguntas';

/** Máximo de caracteres de uma resposta (o servidor recusa mais, depois de aparar). */
export const MAX_RESPOSTA = 1000;

type Pessoa = { nome: string };

export type PropsPergunta = {
  /** null: não existe, ainda não se vê hoje, ou ainda está a carregar (com `aCarregar`). */
  pergunta: { texto: string; /** De onde vem: o baralho ou "Pergunta de hoje". */ origem: string } | null;
  /** A minha resposta (null: ainda não respondi). */
  minha: string | null;
  parRespondeu: boolean;
  /** Só vem preenchida depois de eu responder: antes disso o ecrã nunca a tem. */
  parResposta: string | null;
  eu: Pessoa;
  par: Pessoa | null;
  /** Posso responder ou editar: falso num espaço fechado e numa pergunta que saiu do catálogo. */
  podeResponder: boolean;
  /** A pergunta já saiu do catálogo (só se lê). */
  retirada: boolean;
  aCarregar: boolean;
  /** Erro ao carregar. */
  erro: string | null;
  aoRecarregar: () => void;
  /** Grava a resposta (aparada); rejeita se falhar (o texto fica no campo, com o erro). */
  aoGuardar: (texto: string) => Promise<void>;
  erroDe: (e: unknown) => string;
  aoVoltar: () => void;
  /** Só para os estados de exemplo (/dev/ecra): texto já no campo. */
  inicial?: { texto?: string };
};

export function Pergunta(p: PropsPergunta) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const { height } = useWindowDimensions();
  const [texto, setTexto] = useState(p.inicial?.texto ?? '');
  const [aEditar, setAEditar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aGravar, setAGravar] = useState(false);

  const barra = <BarraVoltar rotuloVoltar={t('perguntas_voltar')} aoVoltar={p.aoVoltar} titulo={t('perguntas_curto')} />;
  if (!p.pergunta) {
    return (
      <Ecra>
        {barra}
        {p.erro ? (
          <ErroCarregar texto={p.erro} aoTentar={p.aoRecarregar} />
        ) : p.aCarregar ? (
          <ActivityIndicator color={c.suave} style={{ paddingVertical: esp.xxl }} />
        ) : (
          <Nota texto={t('erro_pergunta_inexistente')} />
        )}
      </Ecra>
    );
  }

  const aEscrever = p.podeResponder && (p.minha === null || aEditar);
  const guardar = async () => {
    if (aGravar) return;
    setAGravar(true);
    setErro(null);
    try {
      await p.aoGuardar(texto.trim());
      setAEditar(false);
      setTexto('');
    } catch (e) {
      setErro(p.erroDe(e));
    } finally {
      setAGravar(false);
    }
  };
  const editar = () => {
    setTexto(p.minha ?? '');
    setErro(null);
    setAEditar(true);
  };
  const cancelar = () => {
    setAEditar(false);
    setTexto('');
    setErro(null);
  };

  const mao = (s: string) => <Text style={{ ...tipo.mao, color: c.texto }}>{s}</Text>;
  const nota = (s: string) => <Text style={{ ...tipo.subtitulo, color: c.suave }}>{s}</Text>;
  const n = texto.length;
  const podeEditar = p.podeResponder && p.minha !== null && !aEditar;
  // Às cegas, também aqui: a resposta do par só se mostra com a minha guardada, venha o que vier nos dados.
  const parResposta = p.minha !== null ? p.parResposta : null;
  const parRespondeu = p.parRespondeu || p.parResposta !== null;
  const reveladas = p.minha !== null && parRespondeu;
  // Destaque só enquanto é um convite (o par já respondeu e eu ainda posso); senão, neutro.
  const chip = !p.par ? null : reveladas ? (
    <Chip texto={t('perguntas_reveladas')} variante="neutro" testID="chip-estado" />
  ) : (
    <Chip texto={t('diario_as_cegas')} variante={p.podeResponder && parRespondeu ? 'destaque' : 'neutro'} testID="chip-estado" />
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra>
        {barra}
        <View style={{ gap: esp.m }}>
          <Chip texto={p.pergunta.origem} variante="neutro" testID="origem" />
          <Text accessibilityRole="header" style={{ ...tipo.tituloM, color: c.texto }}>
            {p.pergunta.texto}
          </Text>
          {p.retirada ? <Text style={{ ...tipo.subtitulo, color: c.suave }}>{t('perguntas_retirada')}</Text> : null}
        </View>
        {p.erro ? <ErroCarregar texto={p.erro} aoTentar={p.aoRecarregar} /> : null}

        <Cartao>
          {/* Como no diário: o estado à esquerda e "Editar" à direita, numa linha de 24. */}
          {chip || podeEditar ? (
            <View style={{ height: d.alt.chip, flexDirection: 'row', alignItems: 'center', gap: esp.s, marginBottom: esp.l }}>
              {chip}
              <View style={{ flex: 1 }} />
              {podeEditar ? <AcaoTexto titulo={t('perguntas_editar')} rotulo={t('perguntas_editar_rotulo')} aoPremir={editar} testID="editar-resposta" /> : null}
            </View>
          ) : null}
          <Metade nome={t('diario_tu')} inicial={p.eu.nome} quem="eu" recuo={!aEscrever}>
            {aEscrever ? (
              <View style={{ gap: esp.s, marginTop: esp.xs }}>
                <Campo
                  rotulo={t('perguntas_campo')}
                  semRotulo
                  variante="mao"
                  valor={texto}
                  aoMudar={(s) => {
                    setTexto(s);
                    setErro(null);
                  }}
                  placeholder={t('perguntas_campo_exemplo')}
                  maxLength={MAX_RESPOSTA}
                  alturaMax={Math.round(height * 0.32)}
                  autoFocus={aEditar}
                  autoCapitalize="sentences"
                  editable={!aGravar}
                  testID="campo-resposta"
                />
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: esp.m, marginBottom: esp.s }}>
                  <Text accessibilityLiveRegion="polite" style={{ ...tipo.ajuda, color: c.perigo, flex: 1 }}>
                    {erro ?? ''}
                  </Text>
                  <Text style={{ ...tipo.ajuda, color: n >= MAX_RESPOSTA ? c.perigo : c.suave, fontVariant: ['tabular-nums'] }} testID="contador">
                    {t('diario_contador', { n, max: MAX_RESPOSTA })}
                  </Text>
                </View>
                <Botao titulo={t('perguntas_guardar')} aoPremir={() => void guardar()} aCarregar={aGravar} desativado={!texto.trim()} testID="guardar-resposta" />
                {aEditar ? <Botao titulo={t('perguntas_cancelar')} variante="neutro" aoPremir={cancelar} desativado={aGravar} /> : null}
              </View>
            ) : p.minha !== null ? (
              mao(p.minha)
            ) : (
              nota(t('perguntas_eu_sem_resposta'))
            )}
          </Metade>

          {p.par ? (
            <>
              <View style={{ height: 1, backgroundColor: c.linha, marginTop: esp.l }} />
              <Metade nome={p.par.nome} inicial={p.par.nome} quem="par" topo={esp.l} recuo>
                {parResposta !== null ? (
                  mao(parResposta)
                ) : parRespondeu ? (
                  <TextoEscondido
                    linha={tipo.mao.lineHeight}
                    convite={p.podeResponder}
                    texto={p.podeResponder ? t('perguntas_par_ja') : t('perguntas_par_por_revelar')}
                  />
                ) : (
                  nota(p.podeResponder ? t('perguntas_par_ainda_nao') : t('perguntas_par_nao_respondeu'))
                )}
              </Metade>
            </>
          ) : null}
        </Cartao>
      </Ecra>
    </View>
  );
}

type PropsMetade = {
  nome: string;
  inicial: string;
  quem: 'eu' | 'par';
  topo?: number;
  /** O conteúdo começa na coluna do nome (24 + 8); o campo de escrever usa a largura toda. */
  recuo: boolean;
  children: ReactNode;
};

/** Avatar + nome numa linha de 24 e o conteúdo por baixo. */
function Metade({ nome, inicial, quem, topo = 0, recuo, children }: PropsMetade) {
  const { c, d } = useTema();
  const { esp } = d;
  return (
    <View style={{ marginTop: topo }}>
      <View style={{ height: d.alt.avatar, flexDirection: 'row', alignItems: 'center', gap: esp.s }}>
        <Avatar nome={inicial || '?'} quem={quem} />
        <Text style={{ ...d.tipo.cabecalho, color: c.suave }}>{nome}</Text>
      </View>
      <View style={{ paddingLeft: recuo ? d.alt.avatar + esp.s : 0, marginTop: esp.xs }}>{children}</View>
    </View>
  );
}
