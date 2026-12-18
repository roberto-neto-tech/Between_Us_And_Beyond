// Um momento na lista: a 1.ª foto (2:1) por cima, o título e "categoria · local · data" por baixo.
import { memo } from 'react';
import { Text, View, type ImageSourcePropType } from 'react-native';
import type { Momento } from '../api';
import { diaCurto } from '../lib/datas';
import { t } from '../textos';
import { useTema } from '../tema';
import { Cartao, Foto } from '../ui';
import { SlidesFotos } from './SlidesFotos';

type Props = {
  momento: Momento;
  /** Hoje (AAAA-MM-DD): o ano só aparece nas datas de outros anos. */
  hoje: string;
  /** A 1.ª foto (null: ainda sem URL; não se usa se o momento não tiver fotos). */
  capa: ImageSourcePropType | null;
  /** Fotos em slide (Parâmetros): as fontes de todas as fotos e os segundos de cada uma. */
  slides?: { fontes: (ImageSourcePropType | null)[]; segundos: number; pausa?: boolean } | null;
  /** Sem ele, o cartão só se vê (ex.: momentos de um espaço anterior). */
  aoAbrir?: (id: string) => void;
  testID?: string;
};

/** "Restaurante · Porto · 28 nov" (só o que existir). */
export function metaMomento(m: Pick<Momento, 'categoria' | 'local' | 'dia'>, hoje: string): string {
  return [m.categoria, m.local, diaCurto(m.dia, hoje)].filter(Boolean).join(' · ');
}

function CartaoMomentoBase({ momento: m, hoje, capa, slides, aoAbrir, testID }: Props) {
  const { c, d } = useTema();
  const conteudo = (
    <>
      {m.fotos.length > 1 && slides ? (
        <SlidesFotos fontes={slides.fontes} proporcao={d.proporcao.capa} segundos={slides.segundos} pausa={slides.pausa} testID="slides" />
      ) : m.fotos.length > 0 ? (
        <Foto fonte={capa} proporcao={d.proporcao.capa} raio={0} testID="capa" />
      ) : null}
      <View style={{ padding: d.esp.l, gap: d.esp.xs }}>
        <Text style={{ ...d.tipo.secao, color: c.texto }}>{m.titulo}</Text>
        <Text style={{ ...d.tipo.subtitulo, color: c.suave }}>{metaMomento(m, hoje)}</Text>
      </View>
    </>
  );
  if (!aoAbrir) {
    return (
      <Cartao semPadding testID={testID}>
        {conteudo}
      </Cartao>
    );
  }
  return (
    <Cartao semPadding aoPremir={() => aoAbrir(m.id)} rotulo={t('momentos_abrir', { titulo: m.titulo })} testID={testID}>
      {conteudo}
    </Cartao>
  );
}

export const CartaoMomento = memo(CartaoMomentoBase);
