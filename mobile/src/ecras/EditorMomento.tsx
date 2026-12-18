// Editor de um momento (novo ou a editar), só apresentação: a rota app/(tabs)/momentos/editar.tsx
// dá-lhe o ImagePicker e a gravação. Título e data obrigatórios; até 10 fotos.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Text, View, type ImageSourcePropType } from 'react-native';
import { MAX_FOTOS } from '../momentos/fotos';
import type { AoProgresso, DadosMomento, ErrosMomento, FormMomento, FotoEditor } from '../momentos/tipos';
import { MAX_CATEGORIA, MAX_LOCAL, MAX_TEXTO_MOMENTO, MAX_TITULO, validarMomento } from '../momentos/validar';
import { SUGESTOES_CATEGORIA, t } from '../textos';
import { useTema } from '../tema';
import { BarraVoltar, Botao, Campo, CampoData, Ecra, Folha, Miniatura, MiniaturaAdicionar, Sugestoes, Titulo } from '../ui';
import { ErroGeral } from './comum';

export type PropsEditor = {
  /** A editar um que já existe (muda o título do ecrã). */
  editar: boolean;
  inicial: FormMomento;
  fonteDe: (f: FotoEditor) => ImageSourcePropType | null;
  /** Abre a escolha de fotos; devolve as escolhidas (no máximo `max`), [] se cancelar. */
  aoEscolherFotos: (max: number) => Promise<FotoEditor[]>;
  /** Grava; rejeita se falhar (o ecrã mostra `erroDe(e)` e fica aberto). */
  aoGuardar: (dados: DadosMomento, fotos: FotoEditor[], aoProgresso: AoProgresso) => Promise<void>;
  erroDe: (e: unknown) => string;
  /** Pílulas por baixo da categoria (as já usadas e as fixas); por defeito, só as fixas. */
  categorias?: readonly string[];
  aoFechar: () => void;
  /** Avisa quando o formulário passa a ter (ou deixa de ter) alterações por guardar. */
  aoMudarAlterado?: (alterado: boolean) => void;
  /** Mostra a folha "Sair sem guardar?" (a rota abre-a quando a saída é travada). */
  confirmarSaida?: boolean;
  aoSair?: () => void;
  aoContinuar?: () => void;
  /** Só para os estados de exemplo (/dev/ecra): erros já à vista. */
  errosIniciais?: ErrosMomento;
  erroGeralInicial?: string;
};

export function EditorMomento(p: PropsEditor) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const [f, setF] = useState<FormMomento>(p.inicial);
  const [erros, setErros] = useState<ErrosMomento>(p.errosIniciais ?? {});
  const [erroGeral, setErroGeral] = useState<string | null>(p.erroGeralInicial ?? null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const [progresso, setProgresso] = useState<{ i: number; n: number } | null>(null);
  // Posto antes de qualquer await: um duplo toque não grava duas vezes nem abre duas escolhas.
  const ocupado = useRef(false);

  const mudar = <K extends keyof FormMomento>(k: K, v: FormMomento[K]) => {
    setF((a) => ({ ...a, [k]: v }));
    if (k === 'titulo' || k === 'data') setErros((e) => ({ ...e, [k]: undefined }));
    setErroGeral(null);
  };

  const escolher = async () => {
    if (ocupado.current) return;
    const cabem = MAX_FOTOS - f.fotos.length;
    if (cabem <= 0) return;
    ocupado.current = true;
    setAviso(null);
    try {
      const novas = await p.aoEscolherFotos(cabem);
      if (novas.length > cabem) setAviso(t('momentos_fotos_cortadas'));
      if (novas.length > 0) {
        setF((a) => ({
          ...a,
          fotos: [...a.fotos, ...novas].slice(0, MAX_FOTOS),
        }));
        setErroGeral(null);
      }
    } catch {
      setAviso(t('momentos_fotos_erro_abrir'));
    } finally {
      ocupado.current = false;
    }
  };

  const tirar = (chave: string) => {
    setAviso(null);
    setF((a) => ({ ...a, fotos: a.fotos.filter((x) => x.chave !== chave) }));
  };

  const guardar = async () => {
    if (ocupado.current) return;
    const { erros: e, dados } = validarMomento(f);
    setErros(e);
    // Os campos com erro ficam lá em cima: a mensagem ao pé do botão diz onde olhar.
    if (!dados) return setErroGeral(t('momentos_falta'));
    ocupado.current = true;
    setAGravar(true);
    setErroGeral(null);
    try {
      await p.aoGuardar(dados, f.fotos, (i, n) => setProgresso({ i, n }));
    } catch (err) {
      setErroGeral(p.erroDe(err));
    } finally {
      ocupado.current = false;
      setAGravar(false);
      setProgresso(null);
    }
  };

  // Alterado = algum campo ou as fotos diferentes do que estava ao abrir.
  const alterado = JSON.stringify(f) !== JSON.stringify(p.inicial);
  const { aoMudarAlterado } = p;
  useEffect(() => {
    aoMudarAlterado?.(alterado);
  }, [alterado, aoMudarAlterado]);

  const n = f.fotos.length;
  const cheio = n >= MAX_FOTOS;
  const celulas: ReactNode[] = f.fotos.map((foto, i) => (
    <Miniatura
      key={foto.chave}
      fonte={p.fonteDe(foto)}
      rotulo={t('momentos_foto_n', { i: i + 1, n })}
      aoRemover={aGravar ? undefined : () => tirar(foto.chave)}
      rotuloRemover={t('momentos_tirar_foto', { i: i + 1 })}
      testID={`miniatura-${i}`}
    />
  ));
  if (!cheio) {
    celulas.push(
      <MiniaturaAdicionar
        key="adicionar"
        titulo={t('momentos_adicionar')}
        rotulo={t('momentos_adicionar_fotos')}
        aoPremir={() => void escolher()}
        testID="adicionar-fotos"
      />,
    );
  }
  const ajudaFotos = aviso ?? (cheio ? t('momentos_fotos_limite') : null);

  return (
    <>
      <Ecra>
        <BarraVoltar rotuloVoltar={t('momentos_fechar')} aoVoltar={p.aoFechar} icone="fechar" />
        <Titulo titulo={p.editar ? t('momentos_editar_titulo') : t('momentos_novo')} />
        <Campo
          rotulo={t('momentos_campo_titulo')}
          placeholder={t('momentos_campo_titulo_exemplo')}
          valor={f.titulo}
          aoMudar={(s) => mudar('titulo', s)}
          erro={erros.titulo}
          maxLength={MAX_TITULO}
          autoCapitalize="sentences"
          testID="campo-titulo"
        />
        <CampoData rotulo={t('momentos_campo_data')} valor={f.data} aoMudar={(s) => mudar('data', s)} erro={erros.data} testID="campo-data" />
        <View style={{ gap: esp.s }}>
          <Campo
            rotulo={t('momentos_campo_categoria')}
            placeholder={t('momentos_campo_categoria_exemplo')}
            valor={f.categoria}
            aoMudar={(s) => mudar('categoria', s)}
            maxLength={MAX_CATEGORIA}
            autoCapitalize="sentences"
            testID="campo-categoria"
          />
          <Sugestoes
            rotulo={t('momentos_sugestoes')}
            opcoes={p.categorias ?? SUGESTOES_CATEGORIA}
            valor={f.categoria.trim() || null}
            aoEscolher={(v) => mudar('categoria', v ?? '')}
          />
        </View>
        <Campo
          rotulo={t('momentos_campo_local')}
          placeholder={t('momentos_campo_local_exemplo')}
          valor={f.local}
          aoMudar={(s) => mudar('local', s)}
          maxLength={MAX_LOCAL}
          autoCapitalize="words"
          testID="campo-local"
        />
        <Campo
          rotulo={t('momentos_campo_texto')}
          placeholder={t('momentos_campo_texto_exemplo')}
          variante="longo"
          valor={f.texto}
          aoMudar={(s) => mudar('texto', s)}
          maxLength={MAX_TEXTO_MOMENTO}
          autoCapitalize="sentences"
          testID="campo-texto"
        />
        <View style={{ gap: esp.s }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: esp.s,
            }}
          >
            <Text style={{ ...tipo.corpoP, color: c.texto }}>{t('momentos_fotos')}</Text>
            <Text
              style={{
                ...tipo.ajuda,
                color: c.suave,
                fontVariant: ['tabular-nums'],
              }}
              testID="contador-fotos"
            >
              {t('momentos_fotos_contador', { n, max: MAX_FOTOS })}
            </Text>
          </View>
          <Grelha colunas={d.grelha.colunas}>{celulas}</Grelha>
          {ajudaFotos ? (
            <Text accessibilityLiveRegion="polite" style={{ ...tipo.ajuda, color: c.suave }}>
              {ajudaFotos}
            </Text>
          ) : null}
        </View>
        <View style={{ gap: esp.m, paddingTop: esp.s }}>
          <ErroGeral texto={erroGeral} />
          <Botao
            titulo={progresso ? t('momentos_a_enviar', progresso) : aGravar ? t('momentos_a_guardar') : t('momentos_guardar')}
            aoPremir={() => void guardar()}
            aCarregar={aGravar}
            testID="guardar"
          />
        </View>
      </Ecra>
      <Folha
        visivel={!!p.confirmarSaida}
        aoFechar={() => p.aoContinuar?.()}
        titulo={t('momentos_sair_pergunta')}
        texto={t('momentos_sair_texto')}
        testID="folha-sair"
      >
        <Botao titulo={t('momentos_sair')} variante="perigo" aoPremir={() => p.aoSair?.()} testID="confirmar-sair" />
        <Botao titulo={t('momentos_continuar')} variante="neutro" aoPremir={() => p.aoContinuar?.()} />
      </Folha>
    </>
  );
}

/** Linhas de `colunas` células iguais, a 8 umas das outras (a última linha completa-se com vazios). */
function Grelha({ colunas, children }: { colunas: number; children: ReactNode[] }) {
  const { d } = useTema();
  const linhas: ReactNode[][] = [];
  for (let i = 0; i < children.length; i += colunas) linhas.push(children.slice(i, i + colunas));
  return (
    <View style={{ gap: d.esp.s }}>
      {linhas.map((linha, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: d.esp.s }}>
          {Array.from({ length: colunas }, (_, j) => (
            <View key={j} style={{ flex: 1 }}>
              {linha[j] ?? null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
