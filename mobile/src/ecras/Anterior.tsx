// Espaço anterior (só leitura, só apresentação): o diário e os momentos de um espaço arquivado.
// A rota app/(tabs)/nos/anterior.tsx liga-o ao useDiario(espacoId) e aos momentos desse espaço.
import { useCallback, useMemo } from 'react';
import { ActivityIndicator, Text, View, type ImageSourcePropType } from 'react-native';
import type { DiaDiario, Momento } from '../api';
import { CartaoDia } from '../diario/CartaoDia';
import { mesAno } from '../lib/datas';
import { CartaoMomento } from '../momentos/CartaoMomento';
import { t } from '../textos';
import { useTema } from '../tema';
import { BarraVoltar, EcraLista, Opcoes, Titulo, type Secao } from '../ui';

export type Vista = 'diario' | 'momentos';
type Item = { tipo: 'dia'; dia: DiaDiario } | { tipo: 'momento'; momento: Momento };

const VISTAS = [
  { valor: 'diario', texto: t('ant_diario') },
  { valor: 'momentos', texto: t('ant_momentos') },
] as const;

export type PropsAnterior = {
  /** Nome do espaço anterior (null: não há nenhum). */
  nome: string | null;
  vista: Vista;
  aoVista: (v: Vista) => void;
  dias: DiaDiario[];
  momentos: Momento[];
  hoje: string;
  eu: { nome: string };
  fonteDe: (caminho: string) => ImageSourcePropType | null;
  aCarregar: boolean;
  erro: string | null;
  aoVoltar: () => void;
};

/** Só os dias em que alguém escreveu, agrupados por mês. */
function secoesDias(dias: DiaDiario[]): Secao<Item>[] {
  const secoes: Secao<Item>[] = [];
  for (const d of dias) {
    if (!d.meuTexto && !d.parEscreveu && !d.parApagado) continue;
    const mes = mesAno(d.dia);
    const ultima = secoes[secoes.length - 1];
    if (ultima && ultima.titulo === mes) ultima.dados.push({ tipo: 'dia', dia: d });
    else secoes.push({ chave: d.dia.slice(0, 7), titulo: mes, dados: [{ tipo: 'dia', dia: d }] });
  }
  return secoes;
}

export function Anterior(p: PropsAnterior) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const par = useMemo(() => ({ nome: t('ant_par') }), []);
  const secoes = useMemo<Secao<Item>[]>(() => {
    if (p.aCarregar) return [];
    if (p.vista === 'diario') return secoesDias(p.dias);
    return p.momentos.length ? [{ chave: 'momentos', titulo: null, dados: p.momentos.map((m) => ({ tipo: 'momento' as const, momento: m })) }] : [];
  }, [p.aCarregar, p.vista, p.dias, p.momentos]);
  const { hoje, eu, fonteDe } = p;
  const item = useCallback(
    (it: Item) =>
      it.tipo === 'dia' ? (
        <CartaoDia dia={it.dia} hoje={hoje} eu={eu} par={par} fechado aoEscrever={() => {}} testID={`dia-${it.dia.dia}`} />
      ) : (
        <CartaoMomento momento={it.momento} hoje={hoje} capa={it.momento.fotos[0] ? fonteDe(it.momento.fotos[0]) : null} testID={`momento-${it.momento.id}`} />
      ),
    [hoje, eu, par, fonteDe],
  );
  const nota = (texto: string, cor = c.suave) => (
    <Text style={{ ...tipo.paragrafo, color: cor, textAlign: 'center', maxWidth: d.largura.texto, alignSelf: 'center', paddingVertical: esp.l }}>{texto}</Text>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <EcraLista<Item>
        secoes={secoes}
        chave={(it) => (it.tipo === 'dia' ? it.dia.dia : it.momento.id)}
        item={item}
        topo={
          <>
            <BarraVoltar rotuloVoltar={t('nos_voltar')} aoVoltar={p.aoVoltar} titulo={t('nos_anterior')} />
            {p.nome !== null ? (
              <>
                <Titulo titulo={p.nome} subtitulo={t('ant_subtitulo')} />
                <Opcoes<Vista> rotulo={t('ant_ver')} opcoes={VISTAS} valor={p.vista} aoEscolher={p.aoVista} testID="vista" />
              </>
            ) : null}
          </>
        }
        vazio={
          p.aCarregar ? (
            <ActivityIndicator color={c.suave} style={{ paddingVertical: esp.xxl }} />
          ) : (
            <View>
              {p.erro
                ? nota(p.erro, c.perigo)
                : nota(p.nome === null ? t('ant_nenhum') : p.vista === 'diario' ? t('ant_vazio_diario') : t('ant_vazio_momentos'))}
            </View>
          )
        }
      />
    </View>
  );
}
