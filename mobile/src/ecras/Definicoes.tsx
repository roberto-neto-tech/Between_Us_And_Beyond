// Definições (só apresentação): a rota app/(tabs)/nos/definicoes.tsx liga-a ao perfil, ao tema e à api.
import { useRef, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import type { Tratamento } from '../api';
import { NOME_MAX } from '../estado/validar';
import { lerHora } from '../lib/datas';
import { t } from '../textos';
import { useTema } from '../tema';
import { BarraVoltar, Botao, Campo, CampoHora, Cartao, Ecra, Folha, Interruptor, Linha, Opcoes, Titulo } from '../ui';
import { ErroGeral } from './comum';

const TRATAMENTOS = [
  { valor: 'ele', texto: t('perfil_ele') },
  { valor: 'ela', texto: t('perfil_ela') },
  { valor: 'neutro', texto: t('perfil_neutro') },
] as const;
const NOME_TRATAMENTO: Record<Tratamento, string> = { ele: t('perfil_ele'), ela: t('perfil_ela'), neutro: t('perfil_neutro') };

export type PropsDefinicoes = {
  nome: string;
  tratamento: Tratamento;
  lembreteAtivo: boolean;
  /** HH:MM */
  lembreteHora: string;
  /** Nome do tema deste telemóvel. */
  tema: string;
  aoGuardarPerfil: (nome: string, tratamento: Tratamento) => Promise<void>;
  aoMudarLembrete: (ativo: boolean, hora: string) => Promise<void>;
  aoAparencia: () => void;
  aoTerminarSessao: () => Promise<void>;
  aoSairEspaco: () => void;
  aoApagarConta: () => void;
  aoVoltar: () => void;
  erroDe: (e: unknown) => string;
  /** Só para os estados de exemplo (/dev/ecra): uma folha já aberta. */
  folhaInicial?: 'perfil' | 'hora';
};

type Folhas = 'perfil' | 'hora' | null;

export function Definicoes(p: PropsDefinicoes) {
  const { c, d } = useTema();
  const { esp } = d;
  const [folha, setFolha] = useState<Folhas>(p.folhaInicial ?? null);
  // O interruptor muda logo (valor pendente enquanto grava); se falhar, volta atrás e diz o que fazer.
  // Sem nada pendente segue o perfil, que muda depois de `recarregar`.
  const [pendente, setPendente] = useState<boolean | null>(null);
  const ativo = pendente ?? p.lembreteAtivo;
  const ocupado = useRef(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aSair, setASair] = useState(false);

  const mudarLembrete = async (v: boolean) => {
    // Um segundo toque enquanto o primeiro grava é ignorado.
    if (ocupado.current) return;
    ocupado.current = true;
    setPendente(v);
    setErro(null);
    try {
      await p.aoMudarLembrete(v, p.lembreteHora);
    } catch (e) {
      setErro(p.erroDe(e));
    } finally {
      ocupado.current = false;
      setPendente(null);
    }
  };
  const terminar = async () => {
    setASair(true);
    setErro(null);
    try {
      await p.aoTerminarSessao();
    } catch (e) {
      setErro(p.erroDe(e));
      setASair(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra>
        <BarraVoltar rotuloVoltar={t('nos_voltar')} aoVoltar={p.aoVoltar} titulo={t('nos_titulo')} />
        <Titulo titulo={t('def_titulo')} />

        <Secao titulo={t('def_sobre_ti')}>
          <Cartao semPadding estilo={{ paddingHorizontal: esp.l }}>
            <Linha titulo={t('def_nome')} valor={p.nome} aoPremir={() => setFolha('perfil')} testID="linha-nome" />
            <Linha titulo={t('def_tratamento')} valor={NOME_TRATAMENTO[p.tratamento]} aoPremir={() => setFolha('perfil')} separador />
          </Cartao>
        </Secao>

        <Secao titulo={t('def_avisos')}>
          <Cartao semPadding estilo={{ paddingHorizontal: esp.l }}>
            <Interruptor titulo={t('def_lembrete')} ajuda={t('def_lembrete_ajuda')} valor={ativo} aoMudar={(v) => void mudarLembrete(v)} testID="lembrete" />
            {ativo ? <Linha titulo={t('def_hora')} valor={p.lembreteHora} aoPremir={() => setFolha('hora')} separador testID="linha-hora" /> : null}
          </Cartao>
        </Secao>

        <Secao titulo={t('def_app')}>
          <Cartao semPadding estilo={{ paddingHorizontal: esp.l }}>
            <Linha titulo={t('def_aparencia')} valor={p.tema} aoPremir={p.aoAparencia} testID="linha-aparencia" />
          </Cartao>
        </Secao>

        <Secao titulo={t('def_conta')}>
          <View style={{ gap: esp.s }}>
            <Botao titulo={aSair ? t('def_a_terminar') : t('terminarSessao')} variante="neutro" aoPremir={() => void terminar()} aCarregar={aSair} testID="terminar-sessao" />
            <Botao titulo={t('def_sair_espaco')} variante="perigo" aoPremir={p.aoSairEspaco} testID="sair-espaco" />
            <Botao titulo={t('def_apagar_conta')} variante="perigo" aoPremir={p.aoApagarConta} testID="apagar-conta" />
          </View>
        </Secao>
        <ErroGeral texto={erro} />
      </Ecra>
      <FolhaPerfil
        visivel={folha === 'perfil'}
        nome={p.nome}
        tratamento={p.tratamento}
        aoFechar={() => setFolha(null)}
        aoGuardar={p.aoGuardarPerfil}
        erroDe={p.erroDe}
      />
      <FolhaHora
        visivel={folha === 'hora'}
        hora={p.lembreteHora}
        aoFechar={() => setFolha(null)}
        aoGuardar={(h) => p.aoMudarLembrete(true, h)}
        erroDe={p.erroDe}
      />
    </View>
  );
}

/** Título pequeno (maiúsculas) por cima de um grupo de linhas. */
function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  const { c, d } = useTema();
  return (
    <View style={{ gap: d.esp.s }}>
      <Text accessibilityRole="header" style={{ ...d.tipo.rotulo, color: c.suave }}>
        {titulo}
      </Text>
      {children}
    </View>
  );
}

/** Estado de uma folha com um formulário: começa do que está guardado sempre que abre. */
function useAoAbrir(visivel: boolean, repor: () => void) {
  const [aberta, setAberta] = useState(visivel);
  if (visivel !== aberta) {
    setAberta(visivel);
    if (visivel) repor();
  }
}

function useGravar(aoFechar: () => void, erroDe: (e: unknown) => string) {
  const [erro, setErro] = useState<string | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const gravar = async (f: () => Promise<void>) => {
    setAGravar(true);
    setErro(null);
    try {
      await f();
      aoFechar();
    } catch (e) {
      setErro(erroDe(e));
    } finally {
      setAGravar(false);
    }
  };
  return { erro, setErro, aGravar, gravar };
}

type PropsFolhaPerfil = {
  visivel: boolean;
  nome: string;
  tratamento: Tratamento;
  aoFechar: () => void;
  aoGuardar: (nome: string, tratamento: Tratamento) => Promise<void>;
  erroDe: (e: unknown) => string;
};

function FolhaPerfil({ visivel, nome, tratamento, aoFechar, aoGuardar, erroDe }: PropsFolhaPerfil) {
  const { d } = useTema();
  const [texto, setTexto] = useState(nome);
  const [trat, setTrat] = useState<Tratamento>(tratamento);
  const g = useGravar(aoFechar, erroDe);
  useAoAbrir(visivel, () => {
    setTexto(nome);
    setTrat(tratamento);
    g.setErro(null);
  });
  const guardar = () => {
    const limpo = texto.trim();
    if (!limpo) return g.setErro(t('erro_nome_vazio'));
    void g.gravar(() => aoGuardar(limpo, trat));
  };
  return (
    <Folha visivel={visivel} aoFechar={aoFechar} titulo={t('def_sobre_ti')} texto={t('perfil_subtitulo')} testID="folha-perfil">
      <View style={{ gap: d.esp.l, marginBottom: d.esp.s }}>
        <Campo rotulo={t('perfil_nome')} valor={texto} aoMudar={setTexto} maxLength={NOME_MAX} autoCapitalize="words" erro={g.erro} testID="campo-nome" />
        <Opcoes rotulo={t('perfil_tratamento')} opcoes={TRATAMENTOS} valor={trat} aoEscolher={setTrat} testID="tratamento" />
      </View>
      <Botao titulo={t('def_perfil_guardar')} aoPremir={guardar} aCarregar={g.aGravar} testID="guardar-perfil" />
      <Botao titulo={t('nos_cancelar')} variante="neutro" aoPremir={aoFechar} desativado={g.aGravar} />
    </Folha>
  );
}

type PropsFolhaHora = {
  visivel: boolean;
  hora: string;
  aoFechar: () => void;
  aoGuardar: (hora: string) => Promise<void>;
  erroDe: (e: unknown) => string;
};

function FolhaHora({ visivel, hora, aoFechar, aoGuardar, erroDe }: PropsFolhaHora) {
  const [texto, setTexto] = useState(hora);
  const g = useGravar(aoFechar, erroDe);
  useAoAbrir(visivel, () => {
    setTexto(hora);
    g.setErro(null);
  });
  const guardar = () => {
    const h = lerHora(texto);
    if (!h) return g.setErro(t('erro_hora'));
    void g.gravar(() => aoGuardar(h));
  };
  return (
    <Folha visivel={visivel} aoFechar={aoFechar} icone="sino" titulo={t('def_hora_titulo')} texto={t('def_hora_texto')} testID="folha-hora">
      <CampoHora
        rotulo={t('def_hora')}
        valor={texto}
        aoMudar={(s) => {
          setTexto(s);
          g.setErro(null);
        }}
        erro={g.erro}
        testID="campo-hora"
      />
      <Botao titulo={t('def_hora_guardar')} aoPremir={guardar} aCarregar={g.aGravar} testID="guardar-hora" />
      <Botao titulo={t('nos_cancelar')} variante="neutro" aoPremir={aoFechar} desativado={g.aGravar} />
    </Folha>
  );
}
