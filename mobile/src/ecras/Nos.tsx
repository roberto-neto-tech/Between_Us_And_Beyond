// Ecrã Nós (só apresentação): a rota app/(tabs)/nos/index.tsx liga-o ao espaço, ao tema e à api.
import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import type { ResumoNos } from '../api';
import { diaPorExtenso, lerData, paraCampoData } from '../lib/datas';
import { diasJuntosDesde } from '../lib/espaco';
import { textoContagem } from '../objetivos/contagens';
import { t } from '../textos';
import { useTema } from '../tema';
import { Avatar, Botao, Cartao, CampoData, Chip, Ecra, Folha, Icone, IconeCaixa, Linha } from '../ui';
import { Emoji } from '../nos/IconeEspaco';
import { Convite } from './Diario';

type Pessoa = { nome: string };

export type PropsNos = {
  /** Nome do espaço (nomeDoEspaco). */
  nome: string;
  /** O ícone do espaço em grande (72). */
  icone: ReactNode;
  eu: Pessoa;
  par: Pessoa | null;
  codigo: string | null;
  /** AAAA-MM-DD ou null (ainda não escolheram). */
  inicioRelacao: string | null;
  hoje: string;
  /** "21:00" ou "Desligado". */
  lembrete: string;
  /** Nome do tema deste telemóvel. */
  tema: string;
  temAnterior: boolean;
  aoNomeIcone: () => void;
  aoEnviarCodigo: () => void;
  aoDefinicoes: () => void;
  aoTema: () => void;
  aoAnterior: () => void;
  aoSobre: () => void;
  /** Grava a data do início (null tira-a); rejeita se falhar. */
  aoGuardarInicio: (dia: string | null) => Promise<void>;
  erroDe: (e: unknown) => string;
  /** Os números do bloco "Para os dois" (null: ainda não chegaram, ou falharam; o bloco aparece sem eles). */
  resumo?: ResumoNos | null;
  /** A pergunta de hoje, na data do telemóvel (null: não há). */
  perguntaHoje?: { id: string; texto: string } | null;
  /** Sem isto (ecrãs de exemplo antigos), o bloco "Para os dois" não aparece. */
  aoPerguntas?: () => void;
  aoPerguntaHoje?: (id: string) => void;
  /** A contagem que chega primeiro, com os dias que faltam (null: não há nenhuma por chegar). */
  proximaContagem?: { titulo: string; emoji: string | null; dias: number } | null;
  /** Com isto, e sem contagem por chegar, "Para os dois" ganha a linha Contagens (para criar a primeira). */
  aoContagens?: () => void;
  /** Com isto, "Para os dois" ganha a linha Objetivos. */
  aoObjetivos?: () => void;
  /** Com isto, "Para os dois" ganha a linha Cápsulas. */
  aoCapsulas?: () => void;
  /** Só para os estados de exemplo (/dev/ecra): a folha da data já aberta. */
  folhaInicial?: boolean;
};

export function Nos(p: PropsNos) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const [folha, setFolha] = useState(!!p.folhaInicial);
  const perguntaHoje = p.perguntaHoje ?? null;
  const porResponder = p.resumo?.perguntasPorResponder ?? 0;
  const objetivos = p.resumo?.objetivosTotal ?? 0;
  const capsulasParaAbrir = p.resumo?.capsulasParaAbrir ?? 0;
  const contagem = p.proximaContagem ?? null;
  // "Faltam 23 dias · Roma": o emoji escolhido vai ao lado, na sua caixa (e no que o leitor de ecrã diz).
  const textoDaContagem = contagem ? t('nos_contagem', { quando: textoContagem(contagem.dias), titulo: contagem.titulo }) : '';

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra>
        {/* O ícone e o nome levam a "Nome e ícone" (é o que se muda aqui). */}
        <Cartao aoPremir={p.aoNomeIcone} rotulo={t('nos_nome_icone')} estilo={{ backgroundColor: 'transparent', borderWidth: 0, padding: 0 }} testID="nos-heroi">
          <View style={{ alignItems: 'center', gap: esp.m, paddingTop: esp.l }}>
            {p.icone}
            <Text accessibilityRole="header" style={{ ...tipo.titulo, color: c.texto, textAlign: 'center' }}>
              {p.nome}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.s }}>
              <Avatar nome={p.eu.nome} quem="eu" />
              <Text style={{ ...tipo.corpoP, color: c.texto }}>{p.par ? t('nos_par', { eu: p.eu.nome, par: p.par.nome }) : p.eu.nome}</Text>
              {p.par ? <Avatar nome={p.par.nome} quem="par" /> : null}
            </View>
          </View>
        </Cartao>

        {/* Sem par, o convite vem primeiro: é o que falta para o espaço ser a dois. */}
        {!p.par && p.codigo ? <Convite codigo={p.codigo} aoEnviar={p.aoEnviarCodigo} /> : null}

        {p.inicioRelacao ? (
          <DiasJuntos inicio={p.inicioRelacao} hoje={p.hoje} aoPremir={() => setFolha(true)} />
        ) : (
          <Cartao aoPremir={() => setFolha(true)} rotulo={t('nos_quando')} testID="nos-quando">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.m }}>
              <IconeCaixa nome="calendario" testID="ic-calendario" />
              <View style={{ flex: 1, gap: esp.xs }}>
                <Text style={{ ...tipo.secao, color: c.texto }}>{t('nos_quando')}</Text>
                <Text style={{ ...tipo.subtitulo, color: c.suave }}>{t('nos_quando_texto')}</Text>
              </View>
              <Icone nome="seta" tamanho={d.icone.p} cor={c.suave} />
            </View>
          </Cartao>
        )}

        {contagem ? (
          // Só é um botão (com seta) quando há para onde ir.
          p.aoContagens ? (
            <Cartao aoPremir={p.aoContagens} rotulo={contagem.emoji ? `${textoDaContagem} ${contagem.emoji}` : textoDaContagem} testID="nos-contagem">
              <LinhaContagem texto={textoDaContagem} emoji={contagem.emoji} seta />
            </Cartao>
          ) : (
            <Cartao testID="nos-contagem">
              <LinhaContagem texto={textoDaContagem} emoji={contagem.emoji} />
            </Cartao>
          )
        ) : null}

        {perguntaHoje ? (
          <Cartao
            aoPremir={() => p.aoPerguntaHoje?.(perguntaHoje.id)}
            rotulo={`${t('perguntas_hoje')}: ${perguntaHoje.texto}`}
            estilo={{ borderColor: c.linhaForte }}
            testID="nos-pergunta-hoje"
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.m }}>
              <View style={{ flex: 1, gap: esp.m }}>
                <Chip texto={t('perguntas_hoje')} />
                <Text style={{ ...tipo.secao, color: c.texto }}>{perguntaHoje.texto}</Text>
              </View>
              <Icone nome="seta" tamanho={d.icone.p} cor={c.suave} />
            </View>
          </Cartao>
        ) : null}

        {p.aoPerguntas ? (
          <Cartao semPadding estilo={{ paddingHorizontal: esp.l, paddingTop: esp.l }} testID="nos-para-os-dois">
            <Text accessibilityRole="header" style={{ ...tipo.cabecalho, color: c.suave }}>
              {t('nos_para_os_dois')}
            </Text>
            <Linha titulo={t('nos_perguntas')} valor={porResponder > 0 ? t('nos_por_responder', { n: porResponder }) : undefined} aoPremir={p.aoPerguntas} testID="linha-perguntas" />
            {p.aoObjetivos ? (
              <Linha
                titulo={t('nos_objetivos')}
                valor={objetivos > 0 ? t('nos_objetivos_cumpridos', { feitos: p.resumo?.objetivosCumpridos ?? 0, total: objetivos }) : undefined}
                aoPremir={p.aoObjetivos}
                separador
                testID="linha-objetivos"
              />
            ) : null}
            {/* Aparece sempre (é por ela que se escreve a primeira); o número só quando há alguma para abrir. */}
            {p.aoCapsulas ? (
              <Linha
                titulo={t('nos_capsulas')}
                valor={capsulasParaAbrir > 0 ? t('nos_capsulas_para_abrir', { n: capsulasParaAbrir }) : undefined}
                aoPremir={p.aoCapsulas}
                separador
                testID="linha-capsulas"
              />
            ) : null}
            {/* Com uma contagem por chegar, o cartão lá em cima já leva às contagens. */}
            {p.aoContagens && !contagem ? <Linha titulo={t('nos_contagens')} aoPremir={p.aoContagens} separador testID="linha-contagens" /> : null}
          </Cartao>
        ) : null}

        <Cartao semPadding estilo={{ paddingHorizontal: esp.l }}>
          <Linha titulo={t('nos_nome_icone')} aoPremir={p.aoNomeIcone} testID="linha-nome" />
          <Linha titulo={t('nos_lembrete')} valor={p.lembrete} aoPremir={p.aoDefinicoes} separador />
          <Linha titulo={t('nos_tema')} valor={p.tema} aoPremir={p.aoTema} separador />
          <Linha titulo={t('nos_definicoes')} aoPremir={p.aoDefinicoes} separador />
        </Cartao>

        <Cartao semPadding estilo={{ paddingHorizontal: esp.l }}>
          {p.temAnterior ? <Linha titulo={t('nos_anterior')} aoPremir={p.aoAnterior} /> : null}
          <Linha titulo={t('nos_sobre')} aoPremir={p.aoSobre} separador={p.temAnterior} />
        </Cartao>
      </Ecra>
      <FolhaInicio
        visivel={folha}
        inicio={p.inicioRelacao}
        hoje={p.hoje}
        aoFechar={() => setFolha(false)}
        aoGuardar={p.aoGuardarInicio}
        erroDe={p.erroDe}
      />
    </View>
  );
}

/** O recheio do cartão da próxima contagem: calendário, "Faltam 23 dias · Roma" e o emoji escolhido na sua caixa. */
function LinhaContagem({ texto, emoji, seta = false }: { texto: string; emoji: string | null; seta?: boolean }) {
  const { c, d } = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: d.esp.m }}>
      <IconeCaixa nome="calendario" testID="ic-contagem" />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: d.esp.xs }}>
        <Text style={{ ...d.tipo.secao, color: c.texto, flexShrink: 1 }}>{texto}</Text>
        {emoji ? (
          <View testID="av-emoji-contagem" style={{ alignItems: 'center', justifyContent: 'center' }}>
            <Emoji emoji={emoji} tamanho={d.tipo.secao.fontSize} cor={c.texto} />
          </View>
        ) : null}
      </View>
      {seta ? <Icone nome="seta" tamanho={d.icone.p} cor={c.suave} /> : null}
    </View>
  );
}

function DiasJuntos({ inicio, hoje, aoPremir }: { inicio: string; hoje: string; aoPremir: () => void }) {
  const { c, d } = useTema();
  const n = diasJuntosDesde(inicio, hoje);
  // No próprio dia, "0 dias juntos" soa a nada: diz-se que começou hoje.
  const rotulo = n === 0 ? t('nos_comecou_hoje') : n === 1 ? t('nos_ha_um_dia') : t('nos_ha_dias', { n });
  return (
    <Cartao aoPremir={aoPremir} rotulo={rotulo} testID="nos-dias">
      <View style={{ alignItems: 'center', gap: d.esp.xs }}>
        {n === 0 ? (
          <Text style={{ ...d.tipo.titulo, color: c.texto, textAlign: 'center' }}>{t('nos_comecou_hoje')}</Text>
        ) : (
          <>
            <Text style={{ ...d.tipo.numeroGrande, color: c.texto }}>{n}</Text>
            <Text style={{ ...d.tipo.corpoP, color: c.texto }}>{n === 1 ? t('nos_dia') : t('nos_dias')}</Text>
          </>
        )}
        <Text style={{ ...d.tipo.meta, color: c.suave }}>{t('nos_desde', { data: diaPorExtenso(inicio) })}</Text>
      </View>
    </Cartao>
  );
}

type PropsFolha = {
  visivel: boolean;
  inicio: string | null;
  hoje: string;
  aoFechar: () => void;
  aoGuardar: (dia: string | null) => Promise<void>;
  erroDe: (e: unknown) => string;
};

/** Folha para escrever (ou tirar) a data do início, DD/MM/AAAA, até hoje. */
function FolhaInicio({ visivel, inicio, hoje, aoFechar, aoGuardar, erroDe }: PropsFolha) {
  const [texto, setTexto] = useState(inicio ? paraCampoData(inicio) : '');
  const [erro, setErro] = useState<string | null>(null);
  const [aGravar, setAGravar] = useState(false);
  // Ao abrir, começa sempre do que está guardado.
  const [aberta, setAberta] = useState(visivel);
  if (visivel !== aberta) {
    setAberta(visivel);
    if (visivel) {
      setTexto(inicio ? paraCampoData(inicio) : '');
      setErro(null);
    }
  }

  const gravar = async (dia: string | null) => {
    setAGravar(true);
    setErro(null);
    try {
      await aoGuardar(dia);
      aoFechar();
    } catch (e) {
      setErro(erroDe(e));
    } finally {
      setAGravar(false);
    }
  };
  const guardar = () => {
    const dia = lerData(texto);
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(texto.trim())) return setErro(t('erro_data_invalida'));
    if (!dia) return setErro(t('erro_data_inexistente'));
    if (dia > hoje) return setErro(t('erro_data_futura'));
    void gravar(dia);
  };

  return (
    <Folha visivel={visivel} aoFechar={aoFechar} icone="calendario" titulo={t('nos_data_titulo')} texto={t('nos_data_texto')} testID="folha-inicio">
      <CampoData
        rotulo={t('nos_data_campo')}
        valor={texto}
        aoMudar={(s) => {
          setTexto(s);
          setErro(null);
        }}
        erro={erro}
        testID="campo-inicio"
      />
      <Botao titulo={t('nos_data_guardar')} aoPremir={guardar} aCarregar={aGravar} testID="guardar-inicio" />
      {inicio ? <Botao titulo={t('nos_data_tirar')} variante="neutro" aoPremir={() => void gravar(null)} desativado={aGravar} /> : null}
      <Botao titulo={t('nos_cancelar')} variante="neutro" aoPremir={aoFechar} desativado={aGravar} />
    </Folha>
  );
}
