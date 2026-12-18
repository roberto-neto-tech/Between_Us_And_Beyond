// Folha para escrever (ou editar) a particularidade de um dia. O rascunho fica guardado neste
// aparelho enquanto se escreve, e só se apaga depois de gravar com sucesso.
import { useEffect, useRef, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { traduzirErro, type Tratamento } from '../api';
import { eErroDeRede } from '../api/erros';
import { rotuloDia } from '../lib/datas';
import { perguntaDiario } from '../lib/genero';
import { apagarRascunho, guardarRascunho, lerRascunho } from '../lib/rascunho';
import { t } from '../textos';
import { useTema } from '../tema';
import { Botao, Campo, Folha } from '../ui';

/** Máximo de caracteres (o servidor recusa mais do que isto depois de aparar). */
export const MAX_TEXTO = 2000;
/** Espera entre a última tecla e guardar o rascunho (ms). */
export const ESPERA_RASCUNHO = 500;

type Props = {
  /** Dia a escrever (AAAA-MM-DD); null = folha fechada. */
  dia: string | null;
  hoje: string;
  par: { nome: string; tratamento: Tratamento } | null;
  /** O que já escrevi nesse dia (para editar). */
  textoAtual: string | null;
  /** Grava; rejeita se falhar (a folha mostra o erro e fica aberta). */
  aoGuardar: (dia: string, texto: string) => Promise<void>;
  aoFechar: () => void;
  /** Só para os estados de exemplo (/dev/ecra): texto e erro à partida. */
  inicial?: { texto?: string; erro?: string };
};

export function FolhaEscrever({ dia, hoje, par, textoAtual, aoGuardar, aoFechar, inicial }: Props) {
  const { c, d } = useTema();
  const { height } = useWindowDimensions();
  const [texto, setTexto] = useState(inicial?.texto ?? textoAtual ?? '');
  const [erro, setErro] = useState<string | null>(inicial?.erro ?? null);
  const [aGravar, setAGravar] = useState(false);
  // `mostrado`: o dia que a folha mostra (continua lá enquanto desce). `abertoPara`: o dia aberto agora.
  const [mostrado, setMostrado] = useState(dia);
  const [abertoPara, setAbertoPara] = useState<string | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Já se escreveu desde que a folha abriu? Então o rascunho que chega depois não substitui o texto.
  const mudou = useRef(false);
  // Gravação em curso: posto antes de qualquer await, para um duplo toque não gravar duas vezes.
  const aGravarRef = useRef(false);

  // Ao abrir: começa no texto já gravado (o rascunho, se houver, chega a seguir).
  if (dia !== abertoPara) {
    setAbertoPara(dia);
    if (dia) {
      setMostrado(dia);
      setTexto(inicial?.texto ?? textoAtual ?? '');
      setErro(inicial?.erro ?? null);
    }
  }
  useEffect(() => {
    if (!dia || inicial?.texto !== undefined) return;
    let vivo = true;
    mudou.current = false;
    void lerRascunho(dia).then((r) => {
      if (vivo && r !== null && !mudou.current) setTexto(r);
    });
    return () => {
      vivo = false;
    };
  }, [dia, inicial?.texto]);

  // Rascunho à espera de ser guardado (debounce). Ao fechar ou sair, guarda-se logo.
  const pendente = useRef<{ dia: string; texto: string } | null>(null);
  const despejar = () => {
    if (espera.current) clearTimeout(espera.current);
    espera.current = null;
    const p = pendente.current;
    pendente.current = null;
    return p ? guardarRascunho(p.dia, p.texto) : Promise.resolve();
  };
  useEffect(
    () => () => {
      void despejar();
    },
    [],
  );

  const mudar = (s: string) => {
    mudou.current = true;
    setTexto(s);
    setErro(null);
    if (!mostrado) return;
    pendente.current = { dia: mostrado, texto: s };
    if (espera.current) clearTimeout(espera.current);
    espera.current = setTimeout(() => void despejar(), ESPERA_RASCUNHO);
  };

  const guardar = async () => {
    if (!mostrado || aGravarRef.current) return;
    aGravarRef.current = true;
    const alvo = mostrado;
    // Primeiro no aparelho: se a rede falhar, o texto não se perde.
    pendente.current = null;
    await despejar();
    await guardarRascunho(alvo, texto);
    setAGravar(true);
    setErro(null);
    try {
      await aoGuardar(alvo, texto.trim());
      await apagarRascunho(alvo);
      aoFechar();
    } catch (e) {
      setErro(eErroDeRede(e) ? t('semLigacaoRascunho') : traduzirErro(e));
    } finally {
      aGravarRef.current = false;
      setAGravar(false);
    }
  };

  const fechar = () => {
    void despejar();
    aoFechar();
  };

  const pergunta = par ? perguntaDiario(par.nome, par.tratamento) : t('diario_pergunta_sem_par');
  const n = texto.length;
  const noLimite = n >= MAX_TEXTO;
  return (
    <Folha
      visivel={dia !== null}
      aoFechar={fechar}
      titulo={pergunta}
      texto={mostrado ? rotuloDia(mostrado, hoje) : undefined}
      testID="folha-escrever"
    >
      <Campo
        rotulo={pergunta}
        semRotulo
        variante="mao"
        valor={texto}
        aoMudar={mudar}
        maxLength={MAX_TEXTO}
        alturaMax={Math.round(height * 0.32)}
        autoFocus={!inicial}
        autoCapitalize="sentences"
        testID="campo-diario"
      />
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: d.esp.m, marginBottom: d.esp.s }}>
        <Text accessibilityLiveRegion="polite" style={{ ...d.tipo.ajuda, color: c.perigo, flex: 1 }}>
          {erro ?? ''}
        </Text>
        <Text
          accessibilityLabel={t('diario_contador', { n, max: MAX_TEXTO })}
          style={{ ...d.tipo.ajuda, color: noLimite ? c.perigo : c.suave, fontVariant: ['tabular-nums'] }}
          testID="contador"
        >
          {t('diario_contador', { n, max: MAX_TEXTO })}
        </Text>
      </View>
      <Botao titulo={t('diario_guardar')} aoPremir={() => void guardar()} aCarregar={aGravar} desativado={!texto.trim()} testID="guardar" />
    </Folha>
  );
}
