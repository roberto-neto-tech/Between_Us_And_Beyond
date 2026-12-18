// Ecrã do Diário a dois (só apresentação): a rota app/(tabs)/diario.tsx liga-o ao useDiario.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import type { DiaDiario, Tratamento } from '../api';
import { CartaoDia } from '../diario/CartaoDia';
import { mesAno } from '../lib/datas';
import { t } from '../textos';
import { useTema } from '../tema';
import { Botao, Cabecalho, Campo, Cartao, Codigo, EcraLista, Titulo, type Secao } from '../ui';

/** Espera entre a última tecla na procura e o pedido (ms). */
export const ESPERA_PROCURA = 300;

type Pessoa = { nome: string };

export type PropsDiario = {
  /** Nome do espaço (cabeçalho). */
  nome: string;
  /** Ícone do espaço (32) no cabeçalho; sem ele, o coração da app. */
  icone?: ReactNode;
  eu: Pessoa;
  par: (Pessoa & { tratamento: Tratamento }) | null;
  fechado: boolean;
  /** Código de convite (mostrado quando ainda não há par). */
  codigo: string | null;
  dias: DiaDiario[];
  hoje: string;
  diasJuntos: number;
  /** Procura aplicada (a que deu a lista atual). */
  procura: string;
  /** Texto inicial do campo de procura (estados de exemplo). */
  procuraInicial?: string;
  primeiraCarga: boolean;
  aCarregarMais: boolean;
  aRecarregar: boolean;
  erro: string | null;
  aoProcurar: (q: string) => void;
  aoEscrever: (dia: string) => void;
  aoChegarAoFim: () => void;
  aoRecarregar: () => void;
  aoEnviarCodigo: () => void;
  /** Folhas (escrever, avisos) por cima do ecrã. */
  children?: ReactNode;
};

/** Hoje numa secção sem título no topo; o resto agrupado por mês ("Dezembro 2026"). */
export function secoesDoDiario(dias: DiaDiario[], hoje: string, procura: string): Secao<DiaDiario>[] {
  const secoes: Secao<DiaDiario>[] = [];
  let resto = dias;
  if (!procura && dias[0]?.dia === hoje) {
    secoes.push({ chave: 'hoje', titulo: null, dados: [dias[0]] });
    resto = dias.slice(1);
  }
  for (const d of resto) {
    const mes = mesAno(d.dia);
    const ultima = secoes[secoes.length - 1];
    if (ultima && ultima.titulo === mes) ultima.dados.push(d);
    else secoes.push({ chave: d.dia.slice(0, 7), titulo: mes, dados: [d] });
  }
  return secoes;
}

function subtitulo(n: number, comPar: boolean): string {
  if (!comPar) return t('diario_sem_par_juntos');
  if (n <= 0) return t('diario_zero_juntos');
  if (n === 1) return t('diario_um_dia_juntos');
  return t('diario_dias_juntos', { n });
}

export function Diario(p: PropsDiario) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const [q, setQ] = useState(p.procuraInicial ?? '');
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { aoProcurar } = p;
  useEffect(
    () => () => {
      if (espera.current) clearTimeout(espera.current);
    },
    [],
  );
  const mudarProcura = useCallback(
    (s: string) => {
      setQ(s);
      if (espera.current) clearTimeout(espera.current);
      espera.current = null;
      // Campo vazio: a lista volta logo. Com texto: espera que se pare de escrever.
      if (!s.trim()) return aoProcurar('');
      espera.current = setTimeout(() => aoProcurar(s), ESPERA_PROCURA);
    },
    [aoProcurar],
  );

  const secoes = useMemo(() => (p.primeiraCarga ? [] : secoesDoDiario(p.dias, p.hoje, p.procura)), [p.dias, p.hoje, p.procura, p.primeiraCarga]);
  const { hoje, eu, par, fechado, aoEscrever } = p;
  const item = useCallback(
    (dia: DiaDiario) => <CartaoDia dia={dia} hoje={hoje} eu={eu} par={par} fechado={fechado} aoEscrever={aoEscrever} testID={`dia-${dia.dia}`} />,
    [hoje, eu, par, fechado, aoEscrever],
  );

  const nota = (texto: string) => (
    <Text style={{ ...tipo.paragrafo, color: c.suave, textAlign: 'center', maxWidth: d.largura.texto, alignSelf: 'center', paddingVertical: esp.l }}>
      {texto}
    </Text>
  );
  const jaEscreviHoje = !!p.dias.find((dia) => dia.dia === hoje)?.meuTexto;
  const semHistoria = !p.procura && !p.primeiraCarga && p.dias.length <= 1 && !p.erro;

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <EcraLista<DiaDiario>
        secoes={secoes}
        chave={(dia) => dia.dia}
        item={item}
        aoChegarAoFim={p.aoChegarAoFim}
        aRecarregar={p.aRecarregar}
        aoRecarregar={p.aoRecarregar}
        topo={
          <>
            <Cabecalho
              nome={p.nome}
              icone={p.icone}
              acao={fechado ? undefined : { icone: 'mais', rotulo: jaEscreviHoje ? t('diario_editar') : t('diario_escrever'), aoPremir: () => aoEscrever(hoje) }}
            />
            <Titulo titulo={t('diario_titulo')} subtitulo={subtitulo(p.diasJuntos, !!par)} />
            <Campo
              rotulo={t('diario_procurar')}
              semRotulo
              icone="procurar"
              placeholder={t('diario_procurar')}
              valor={q}
              aoMudar={mudarProcura}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
              testID="procurar"
            />
            {!par && p.codigo ? <Convite codigo={p.codigo} aoEnviar={p.aoEnviarCodigo} /> : null}
            {p.erro ? <ErroDiario texto={p.erro} aoTentar={p.aoRecarregar} /> : null}
          </>
        }
        vazio={
          p.primeiraCarga ? (
            <ActivityIndicator color={c.suave} style={{ paddingVertical: esp.xxl }} />
          ) : p.procura ? (
            <View>
              {nota(t('diario_procura_vazia', { q: p.procura }))}
            </View>
          ) : null
        }
        fim={
          p.aCarregarMais ? (
            <ActivityIndicator color={c.suave} style={{ paddingVertical: esp.l }} />
          ) : semHistoria ? (
            <View>{nota(t('diario_vazio'))}</View>
          ) : null
        }
      />
      {p.children}
    </View>
  );
}

/** Convite ao par: o código e "Enviar" (Diário, Nós e Cápsulas, enquanto o par não entra). `texto` troca a frase do diário. */
export function Convite({ codigo, aoEnviar, texto }: { codigo: string; aoEnviar: () => void; texto?: string }) {
  const { c, d } = useTema();
  return (
    <Cartao testID="convite">
      <View style={{ gap: d.esp.l }}>
        <View style={{ gap: d.esp.xs }}>
          <Text accessibilityRole="header" style={{ ...d.tipo.secao, color: c.texto }}>
            {t('diario_convidar_titulo')}
          </Text>
          <Text style={{ ...d.tipo.paragrafo, color: c.suave }}>{texto ?? t('diario_convidar_texto')}</Text>
        </View>
        <Codigo codigo={codigo} />
        <Botao titulo={t('diario_enviar')} icone="partilhar" variante="secundario" aoPremir={aoEnviar} testID="enviar-codigo" />
      </View>
    </Cartao>
  );
}

function ErroDiario({ texto, aoTentar }: { texto: string; aoTentar: () => void }) {
  const { c, d } = useTema();
  return (
    <Cartao testID="erro-diario">
      <View style={{ gap: d.esp.m }}>
        <Text accessibilityLiveRegion="polite" style={{ ...d.tipo.paragrafo, color: c.perigo }}>
          {texto}
        </Text>
        <Botao titulo={t('tentarOutraVez')} variante="neutro" aoPremir={aoTentar} />
      </View>
    </Cartao>
  );
}
