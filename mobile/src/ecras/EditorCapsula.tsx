// Escrever (ou editar) uma cápsula do tempo, só apresentação: a rota app/(tabs)/nos/capsulas/escrever.tsx
// dá-lhe a gravação. A data verifica-se aqui, na data do telemóvel, antes de enviar: de amanhã a 10 anos.
import { useRef, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import type { Capsula, NovaCapsula } from '../api';
import { limitesDeAbertura } from '../capsulas/seccoes';
import { lerData, paraCampoData } from '../lib/datas';
import { t } from '../textos';
import { useTema } from '../tema';
import { BarraVoltar, Botao, Campo, CampoData, Ecra, Folha, Titulo } from '../ui';
import { ErroGeral } from './comum';

/** Os limites de `write_capsule` (depois de aparar). */
export const MAX_TITULO_CAPSULA = 60;
export const MAX_CARTA = 5000;

export type FormCapsula = { titulo: string; texto: string; data: string };
export type ErrosCapsula = { titulo?: string; texto?: string; data?: string };

export const formCapsulaVazia = (): FormCapsula => ({ titulo: '', texto: '', data: '' });
export const formDeCapsula = (c: Capsula): FormCapsula => ({ titulo: c.titulo, texto: c.texto ?? '', data: paraCampoData(c.abreEm) });

/**
 * Erros por campo, ou os dados limpos (aparados). `dataGuardada` é a data de uma cápsula que já existe:
 * se não mudar, não se volta a verificar o intervalo (como `update_capsule`), para se poder corrigir
 * só o título ou a carta.
 */
export function validarCapsula(f: FormCapsula, hoje: string, dataGuardada: string | null): { erros: ErrosCapsula; dados: NovaCapsula | null } {
  const titulo = f.titulo.trim();
  const texto = f.texto.trim();
  const abreEm = lerData(f.data);
  const erros: ErrosCapsula = {};
  if (!titulo) erros.titulo = t('erro_titulo_vazio');
  else if (titulo.length > MAX_TITULO_CAPSULA) erros.titulo = t('erro_titulo_longo_max', { max: MAX_TITULO_CAPSULA });
  if (!texto) erros.texto = t('erro_texto_vazio');
  else if (texto.length > MAX_CARTA) erros.texto = t('erro_texto_longo');
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(f.data.trim())) erros.data = t('erro_data_invalida');
  else if (!abreEm) erros.data = t('erro_data_inexistente');
  else if (abreEm !== dataGuardada) {
    const { min, max } = limitesDeAbertura(hoje);
    if (abreEm < min || abreEm > max) erros.data = t('erro_data_fora_do_limite');
  }
  if (Object.keys(erros).length > 0 || !abreEm) return { erros, dados: null };
  return { erros, dados: { titulo, texto, abreEm } };
}

export type PropsEditorCapsula = {
  /** A editar uma que já existe (muda o título do ecrã). */
  editar: boolean;
  inicial: FormCapsula;
  /** Hoje (AAAA-MM-DD), na data do telemóvel. */
  hoje: string;
  /** A data já guardada (AAAA-MM-DD) de uma cápsula a editar; null numa nova. */
  dataGuardada: string | null;
  /** Para quem é. */
  par: { nome: string } | null;
  /** Escrevi-a e ainda ninguém a abriu. */
  podeApagar: boolean;
  /** Grava; rejeita se falhar (o ecrã mostra `erroDe(e)` e fica aberto). */
  aoGuardar: (dados: NovaCapsula) => Promise<void>;
  aoApagar: () => Promise<void>;
  erroDe: (e: unknown) => string;
  aoFechar: () => void;
  /** Só para os estados de exemplo (/dev/ecra): erros já à vista. */
  errosIniciais?: ErrosCapsula;
};

export function EditorCapsula(p: PropsEditorCapsula) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const { height } = useWindowDimensions();
  const [f, setF] = useState<FormCapsula>(p.inicial);
  const [erros, setErros] = useState<ErrosCapsula>(p.errosIniciais ?? {});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const [apagar, setApagar] = useState(false);
  const [aApagar, setAApagar] = useState(false);
  // Posto antes de qualquer await: um duplo toque não grava nem apaga duas vezes.
  const ocupado = useRef(false);

  const mudar = (k: keyof FormCapsula, v: string) => {
    setF((a) => ({ ...a, [k]: v }));
    setErros((e) => ({ ...e, [k]: undefined }));
    setErroGeral(null);
  };

  const guardar = async () => {
    if (ocupado.current) return;
    const { erros: e, dados } = validarCapsula(f, p.hoje, p.dataGuardada);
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

  const n = f.texto.length;
  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra>
        <BarraVoltar rotuloVoltar={t('objetivos_fechar')} aoVoltar={p.aoFechar} icone="fechar" />
        <Titulo titulo={p.editar ? t('capsulas_editar_titulo') : t('capsulas_nova')} subtitulo={p.par ? t('capsulas_nova_texto', { par: p.par.nome }) : undefined} />
        <Campo
          rotulo={t('objetivos_campo_titulo')}
          placeholder={t('capsulas_campo_titulo_exemplo')}
          valor={f.titulo}
          aoMudar={(s) => mudar('titulo', s)}
          erro={erros.titulo}
          maxLength={MAX_TITULO_CAPSULA}
          autoCapitalize="sentences"
          testID="campo-titulo"
        />
        <View style={{ gap: esp.s }}>
          <Campo
            rotulo={t('capsulas_campo_carta')}
            placeholder={t('capsulas_campo_carta_exemplo')}
            variante="mao"
            valor={f.texto}
            aoMudar={(s) => mudar('texto', s)}
            maxLength={MAX_CARTA}
            alturaMax={Math.round(height * 0.4)}
            autoCapitalize="sentences"
            testID="campo-carta"
          />
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: esp.m }}>
            <Text accessibilityLiveRegion="polite" style={{ ...tipo.ajuda, color: c.perigo, flex: 1 }}>
              {erros.texto ?? ''}
            </Text>
            <Text style={{ ...tipo.ajuda, color: n >= MAX_CARTA ? c.perigo : c.suave, fontVariant: ['tabular-nums'] }} testID="contador">
              {t('diario_contador', { n, max: MAX_CARTA })}
            </Text>
          </View>
        </View>
        <CampoData
          rotulo={t('capsulas_campo_data')}
          valor={f.data}
          aoMudar={(s) => mudar('data', s)}
          erro={erros.data}
          ajuda={t('capsulas_campo_data_ajuda')}
          testID="campo-data"
        />
        <View style={{ gap: esp.m, paddingTop: esp.s }}>
          <ErroGeral texto={erroGeral} />
          <Botao titulo={t('objetivos_guardar')} aoPremir={() => void guardar()} aCarregar={aGravar} testID="guardar" />
          {p.podeApagar ? <Botao titulo={t('capsulas_apagar')} variante="perigo" aoPremir={() => setApagar(true)} desativado={aGravar} testID="apagar" /> : null}
        </View>
      </Ecra>
      <Folha
        visivel={apagar}
        aoFechar={() => setApagar(false)}
        icone="lixo"
        titulo={t('capsulas_apagar_pergunta')}
        texto={t('capsulas_apagar_texto')}
        testID="folha-apagar"
      >
        <Botao titulo={t('objetivos_apagar_sim')} variante="perigo" aoPremir={() => void confirmarApagar()} aCarregar={aApagar} testID="confirmar-apagar" />
        <Botao titulo={t('objetivos_cancelar')} variante="neutro" aoPremir={() => setApagar(false)} desativado={aApagar} />
      </Folha>
    </View>
  );
}
