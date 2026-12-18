// Nós → Definições → Parâmetros: um grupo por área da app (Diário, Momentos, …), neste telemóvel.
// Para juntar um parâmetro: ver src/estado/parametros.tsx e acrescentá-lo ao grupo da área em GRUPOS.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { SEGUNDOS_SLIDES, type Parametros as Valores } from '../estado/parametros';
import { t } from '../textos';
import { useTema } from '../tema';
import { BarraVoltar, Cartao, Ecra, Interruptor, Opcoes, Titulo } from '../ui';
import { Secao } from './comum';

export type PropsParametros = {
  parametros: Valores;
  aoMudar: (parcial: Partial<Valores>) => void;
  aoVoltar: () => void;
};

type Grupo = {
  area: 'diario' | 'momentos' | 'nos';
  titulo: string;
  /** Os parâmetros da área; um grupo sem nenhum não aparece. */
  itens: (p: PropsParametros) => ReactNode[];
};

const OPCOES_SEGUNDOS = SEGUNDOS_SLIDES.map((n) => ({ valor: String(n), texto: t('param_segundos', { n }) }));

const GRUPOS: Grupo[] = [
  { area: 'diario', titulo: t('tab_diario'), itens: () => [] },
  {
    area: 'momentos',
    titulo: t('tab_momentos'),
    itens: ({ parametros: v, aoMudar }) => [
      <Interruptor
        key="slides"
        titulo={t('param_slides')}
        ajuda={t('param_slides_ajuda')}
        valor={v.momentosSlides}
        aoMudar={(x) => aoMudar({ momentosSlides: x })}
        testID="param-slides"
      />,
      v.momentosSlides ? (
        <TempoSlides key="tempo" valor={v.momentosSlidesSegundos} aoMudar={(n) => aoMudar({ momentosSlidesSegundos: n })} />
      ) : null,
    ],
  },
  { area: 'nos', titulo: t('tab_nos'), itens: () => [] },
];

function TempoSlides({ valor, aoMudar }: { valor: number; aoMudar: (n: number) => void }) {
  const { c, d } = useTema();
  return (
    <View style={{ paddingVertical: d.esp.m, borderTopWidth: 1, borderTopColor: c.linha }}>
      <Opcoes rotulo={t('param_slides_tempo')} opcoes={OPCOES_SEGUNDOS} valor={String(valor)} aoEscolher={(v) => aoMudar(Number(v))} testID="param-segundos" />
    </View>
  );
}

export function Parametros(p: PropsParametros) {
  const { d } = useTema();
  return (
    <Ecra>
      <BarraVoltar rotuloVoltar={t('def_voltar')} aoVoltar={p.aoVoltar} titulo={t('def_titulo')} />
      <Titulo titulo={t('param_titulo')} subtitulo={t('param_subtitulo')} />
      {GRUPOS.map((g) => {
        const itens = g.itens(p).filter(Boolean);
        if (itens.length === 0) return null;
        return (
          <Secao key={g.area} titulo={g.titulo}>
            <Cartao semPadding estilo={{ paddingHorizontal: d.esp.l }}>{itens}</Cartao>
          </Secao>
        );
      })}
    </Ecra>
  );
}
