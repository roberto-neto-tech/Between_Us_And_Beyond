// Editor de uma contagem (nova ou a editar), só apresentação: a rota app/(tabs)/nos/contagens/editar.tsx
// dá-lhe a gravação. Qualquer um dos dois edita; "Apagar" só aparece a quem a criou.
import { useRef, useState } from 'react';
import { View } from 'react-native';
import type { NovaContagem } from '../api';
import { MAX_TITULO_CONTAGEM, validarContagem, type ErrosContagem, type FormContagem } from '../objetivos/validar';
import { t } from '../textos';
import { useTema } from '../tema';
import { BarraVoltar, Botao, Campo, CampoData, Cartao, Ecra, Folha, Interruptor, Titulo } from '../ui';
import { ErroGeral } from './comum';

export type PropsEditorContagem = {
  /** A editar uma que já existe (muda o título do ecrã). */
  editar: boolean;
  inicial: FormContagem;
  /** Só quem criou a contagem a apaga. */
  podeApagar: boolean;
  /** Grava; rejeita se falhar (o ecrã mostra `erroDe(e)` e fica aberto). */
  aoGuardar: (dados: NovaContagem) => Promise<void>;
  aoApagar: () => Promise<void>;
  erroDe: (e: unknown) => string;
  aoFechar: () => void;
  /** Só para os estados de exemplo (/dev/ecra): erros já à vista. */
  errosIniciais?: ErrosContagem;
};

export function EditorContagem(p: PropsEditorContagem) {
  const { c, d } = useTema();
  const { esp } = d;
  const [f, setF] = useState<FormContagem>(p.inicial);
  const [erros, setErros] = useState<ErrosContagem>(p.errosIniciais ?? {});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const [apagar, setApagar] = useState(false);
  const [aApagar, setAApagar] = useState(false);
  // Posto antes de qualquer await: um duplo toque não grava nem apaga duas vezes.
  const ocupado = useRef(false);

  const mudar = <K extends keyof FormContagem>(k: K, v: FormContagem[K]) => {
    setF((a) => ({ ...a, [k]: v }));
    if (k !== 'anual') setErros((e) => ({ ...e, [k]: undefined }));
    setErroGeral(null);
  };

  const guardar = async () => {
    if (ocupado.current) return;
    const { erros: e, dados } = validarContagem(f);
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
        <Titulo titulo={p.editar ? t('contagens_editar_titulo') : t('contagens_nova')} />
        <Campo
          rotulo={t('objetivos_campo_titulo')}
          placeholder={t('contagens_campo_titulo_exemplo')}
          valor={f.titulo}
          aoMudar={(s) => mudar('titulo', s)}
          erro={erros.titulo}
          maxLength={MAX_TITULO_CONTAGEM}
          autoCapitalize="sentences"
          testID="campo-titulo"
        />
        <CampoData rotulo={t('contagens_campo_data')} valor={f.data} aoMudar={(s) => mudar('data', s)} erro={erros.data} testID="campo-data" />
        <Campo
          rotulo={t('contagens_campo_emoji')}
          placeholder={t('contagens_campo_emoji_exemplo')}
          valor={f.emoji}
          aoMudar={(s) => mudar('emoji', s)}
          erro={erros.emoji}
          autoCorrect={false}
          testID="campo-emoji"
        />
        <Cartao semPadding estilo={{ paddingHorizontal: esp.l }}>
          <Interruptor
            titulo={t('contagens_campo_anual')}
            ajuda={t('contagens_campo_anual_ajuda')}
            valor={f.anual}
            aoMudar={(v) => mudar('anual', v)}
            testID="anual"
          />
        </Cartao>
        <View style={{ gap: esp.m, paddingTop: esp.s }}>
          <ErroGeral texto={erroGeral} />
          <Botao titulo={t('objetivos_guardar')} aoPremir={() => void guardar()} aCarregar={aGravar} testID="guardar" />
          {p.podeApagar ? <Botao titulo={t('contagens_apagar')} variante="perigo" aoPremir={() => setApagar(true)} desativado={aGravar} testID="apagar" /> : null}
        </View>
      </Ecra>
      <Folha
        visivel={apagar}
        aoFechar={() => setApagar(false)}
        icone="lixo"
        titulo={t('contagens_apagar_pergunta')}
        texto={t('objetivos_apagar_texto')}
        testID="folha-apagar"
      >
        <Botao titulo={t('objetivos_apagar_sim')} variante="perigo" aoPremir={() => void confirmarApagar()} aCarregar={aApagar} testID="confirmar-apagar" />
        <Botao titulo={t('objetivos_cancelar')} variante="neutro" aoPremir={() => setApagar(false)} desativado={aApagar} />
      </Folha>
    </View>
  );
}
