// Editor de um objetivo (novo ou a editar), só apresentação: a rota app/(tabs)/nos/objetivos/editar.tsx
// dá-lhe a gravação. Qualquer um dos dois edita; "Apagar" só aparece a quem o criou.
import { useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import type { NovoObjetivo } from '../api';
import { Emoji } from '../nos/IconeEspaco';
import { CATEGORIAS, MAX_NOTA_OBJETIVO, MAX_TITULO_OBJETIVO, validarObjetivo, type ErrosObjetivo, type FormObjetivo } from '../objetivos/validar';
import { t } from '../textos';
import { useTema } from '../tema';
import { BarraVoltar, Botao, Campo, CampoData, Ecra, Escolhas, Folha, Titulo } from '../ui';
import { ErroGeral } from './comum';
import { nomeDaCategoria } from './Objetivos';
import { Nota } from './Perguntas';

/** O emoji de cada categoria nas células do editor (o nome fica no rótulo e ao lado de "Categoria"). */
const EMOJI_CATEGORIA = { viagem: '✈️', marcos: '🏁', encontros: '🥂', casa: '🏠', outros: '✨' } as const;

export type PropsEditorObjetivo = {
  /** A editar um que já existe (muda o título do ecrã). */
  editar: boolean;
  inicial: FormObjetivo;
  /** Só quem criou o objetivo o apaga. */
  podeApagar: boolean;
  /** Grava; rejeita se falhar (o ecrã mostra `erroDe(e)` e fica aberto). */
  aoGuardar: (dados: NovoObjetivo) => Promise<void>;
  aoApagar: () => Promise<void>;
  erroDe: (e: unknown) => string;
  aoFechar: () => void;
  /** Só para os estados de exemplo (/dev/ecra): erros já à vista. */
  errosIniciais?: ErrosObjetivo;
};

export function EditorObjetivo(p: PropsEditorObjetivo) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const [f, setF] = useState<FormObjetivo>(p.inicial);
  const [erros, setErros] = useState<ErrosObjetivo>(p.errosIniciais ?? {});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const [apagar, setApagar] = useState(false);
  const [aApagar, setAApagar] = useState(false);
  // Posto antes de qualquer await: um duplo toque não grava nem apaga duas vezes.
  const ocupado = useRef(false);

  const mudar = <K extends keyof FormObjetivo>(k: K, v: FormObjetivo[K]) => {
    setF((a) => ({ ...a, [k]: v }));
    setErros((e) => ({ ...e, [k]: undefined }));
    setErroGeral(null);
  };

  const guardar = async () => {
    if (ocupado.current) return;
    const { erros: e, dados } = validarObjetivo(f);
    setErros(e);
    if (!dados) return setErroGeral(t('objetivos_falta'));
    ocupado.current = true;
    setAGravar(true);
    setErroGeral(null);
    try {
      await p.aoGuardar(dados);
    } catch (err) {
      setErroGeral(p.erroDe(err));
    } finally {
      ocupado.current = false;
      setAGravar(false);
    }
  };

  const confirmarApagar = async () => {
    if (ocupado.current) return;
    ocupado.current = true;
    setAApagar(true);
    try {
      await p.aoApagar();
    } catch (err) {
      setApagar(false);
      setErroGeral(p.erroDe(err));
    } finally {
      ocupado.current = false;
      setAApagar(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra>
        <BarraVoltar rotuloVoltar={t('objetivos_fechar')} aoVoltar={p.aoFechar} icone="fechar" />
        <Titulo titulo={p.editar ? t('objetivos_editar_titulo') : t('objetivos_novo')} />
        <Campo
          rotulo={t('objetivos_campo_titulo')}
          placeholder={t('objetivos_campo_titulo_exemplo')}
          valor={f.titulo}
          aoMudar={(s) => mudar('titulo', s)}
          erro={erros.titulo}
          maxLength={MAX_TITULO_OBJETIVO}
          autoCapitalize="sentences"
          testID="campo-titulo"
        />
        <View style={{ gap: esp.s }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: esp.s }}>
            <Text style={{ ...tipo.corpoP, color: c.texto }}>{t('objetivos_campo_categoria')}</Text>
            <Text style={{ ...tipo.ajuda, color: c.suave }} testID="categoria-escolhida">
              {nomeDaCategoria(f.categoria)}
            </Text>
          </View>
          <Escolhas
            rotulo={t('objetivos_campo_categoria')}
            colunas={CATEGORIAS.length}
            valor={f.categoria}
            aoEscolher={(v) => mudar('categoria', CATEGORIAS.find((x) => x === v) ?? 'outros')}
            itens={CATEGORIAS.map((x) => ({
              chave: x,
              rotulo: nomeDaCategoria(x),
              conteudo: (
                <View testID={`av-categoria-${x}`} style={{ alignItems: 'center', justifyContent: 'center' }}>
                  <Emoji emoji={EMOJI_CATEGORIA[x]} tamanho={24} cor={c.texto} />
                </View>
              ),
            }))}
            testID="categorias"
          />
        </View>
        <Campo
          rotulo={t('objetivos_campo_nota')}
          placeholder={t('objetivos_campo_nota_exemplo')}
          variante="longo"
          valor={f.nota}
          aoMudar={(s) => mudar('nota', s)}
          erro={erros.nota}
          maxLength={MAX_NOTA_OBJETIVO}
          autoCapitalize="sentences"
          testID="campo-nota"
        />
        <CampoData rotulo={t('objetivos_campo_data')} valor={f.data} aoMudar={(s) => mudar('data', s)} erro={erros.data} opcional testID="campo-data" />
        <View style={{ gap: esp.m, paddingTop: esp.s }}>
          <ErroGeral texto={erroGeral} />
          <Botao titulo={t('objetivos_guardar')} aoPremir={() => void guardar()} aCarregar={aGravar} testID="guardar" />
          {p.podeApagar ? <Botao titulo={t('objetivos_apagar')} variante="perigo" aoPremir={() => setApagar(true)} desativado={aGravar} testID="apagar" /> : null}
        </View>
      </Ecra>
      <Folha
        visivel={apagar}
        aoFechar={() => setApagar(false)}
        icone="lixo"
        titulo={t('objetivos_apagar_pergunta')}
        texto={t('objetivos_apagar_texto')}
        testID="folha-apagar"
      >
        <Botao titulo={t('objetivos_apagar_sim')} variante="perigo" aoPremir={() => void confirmarApagar()} aCarregar={aApagar} testID="confirmar-apagar" />
        <Botao titulo={t('objetivos_cancelar')} variante="neutro" aoPremir={() => setApagar(false)} desativado={aApagar} />
      </Folha>
    </View>
  );
}

/** No lugar do editor quando não há o que editar: a carregar, já não existe, ou espaço só para leitura. */
export function SemEditor({ texto, aCarregar, aoFechar }: { texto: string | null; aCarregar: boolean; aoFechar: () => void }) {
  const { c, d } = useTema();
  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra>
        <BarraVoltar rotuloVoltar={t('objetivos_fechar')} aoVoltar={aoFechar} icone="fechar" />
        {aCarregar ? <ActivityIndicator color={c.suave} style={{ paddingVertical: d.esp.xxl }} /> : texto ? <Nota texto={texto} /> : null}
      </Ecra>
    </View>
  );
}
