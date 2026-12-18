// Nós → Cápsulas do tempo (só apresentação): as que tenho para abrir, as que ainda estão fechadas, as
// que já abri e as que escrevi. A lista nunca mostra a carta de ninguém: só título, de quem e a data.
// A rota app/(tabs)/nos/capsulas/index.tsx liga-o à api.
import { useMemo } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import type { Capsula } from '../api';
import { seccoesCapsulas, textoAberta, textoAbre } from '../capsulas/seccoes';
import { diaPorExtenso } from '../lib/datas';
import { t } from '../textos';
import { ajustarParaContraste, useTema } from '../tema';
import { BarraVoltar, Cartao, EcraLista, Icone, IconeCaixa, Titulo, type Secao } from '../ui';
import { Convite } from './Diario';
import { Vazio } from './Objetivos';
import { ErroCarregar, Nota } from './Perguntas';

export type PropsCapsulas = {
  capsulas: Capsula[];
  /** Quem sou eu: separa as que são para mim das que escrevi. */
  euId: string | null;
  /** O nome de quem escreveu ou de quem recebe (null: já não está cá). */
  nomeDe: (userId: string | null) => string | null;
  /** O par (null: ainda não entrou; sem par não se escreve). */
  par: { nome: string } | null;
  /** O código do espaço, para o convite enquanto não há par. */
  codigo: string | null;
  /** Hoje (AAAA-MM-DD), na data do telemóvel. */
  hoje: string;
  /** Espaço só para leitura: sem escrever. */
  fechado: boolean;
  aCarregar: boolean;
  erro: string | null;
  aoRecarregar: () => void;
  aoEscrever: () => void;
  aoVer: (id: string) => void;
  aoEnviarCodigo: () => void;
  aoVoltar: () => void;
};

type Grupo = 'paraAbrir' | 'fechadas' | 'abertas' | 'escritas';
type Item = { grupo: Grupo; c: Capsula };

export function Capsulas(p: PropsCapsulas) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const podeEscrever = !!p.par && !p.fechado;

  const secoes = useMemo<Secao<Item>[]>(() => {
    const s = seccoesCapsulas(p.capsulas, p.euId ?? '');
    const de = (grupo: Grupo, titulo: string): Secao<Item> => ({ chave: grupo, titulo, dados: s[grupo].map((x) => ({ grupo, c: x })) });
    return [
      de('paraAbrir', t('capsulas_s_para_abrir')),
      de('fechadas', t('capsulas_s_fechadas')),
      de('abertas', t('capsulas_s_abertas')),
      de('escritas', t('capsulas_s_escritas')),
    ].filter((x) => x.dados.length > 0);
  }, [p.capsulas, p.euId]);

  const item = ({ grupo, c: k }: Item) => {
    const minha = grupo === 'escritas';
    const nome = p.nomeDe(minha ? k.destinatarioId : k.autorId);
    const quem = nome ? t(minha ? 'capsulas_para' : 'capsulas_de', { nome }) : null;
    const paraAbrir = grupo === 'paraAbrir';
    const quando = k.abertaEm
      ? textoAberta(k.abertaEm)
      : paraAbrir
        ? t('capsulas_ja_podes')
        : minha && k.abreEm <= p.hoje
          ? t('capsulas_desde', { data: diaPorExtenso(k.abreEm) })
          : textoAbre(k);
    return (
      <Cartao
        aoPremir={() => p.aoVer(k.id)}
        rotulo={[k.titulo, quem, quando].filter(Boolean).join(', ')}
        estilo={paraAbrir ? { borderColor: c.linhaForte } : undefined}
        testID={`capsula-${k.id}`}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.m }}>
          {/* Envelope no que é carta para ler; ampulheta no que escrevi e ainda espera pelo dia. */}
          <IconeCaixa nome={minha && !k.abertaEm ? 'ampulheta' : 'envelope'} testID={`ic-capsula-${k.id}`} />
          <View style={{ flex: 1, gap: esp.xs }}>
            <Text style={{ ...tipo.secao, color: c.texto }}>{k.titulo}</Text>
            {quem ? <Text style={{ ...tipo.subtitulo, color: c.suave }}>{quem}</Text> : null}
            <Text style={{ ...tipo.nota, color: paraAbrir ? ajustarParaContraste(c.destaqueTexto, c.cartao) : c.suave }}>{quando}</Text>
          </View>
          <Icone nome="seta" tamanho={d.icone.p} cor={c.suave} />
        </View>
      </Cartao>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <EcraLista<Item>
        secoes={secoes}
        chave={(it) => it.c.id}
        item={item}
        topo={
          <>
            <BarraVoltar
              rotuloVoltar={t('nos_voltar')}
              aoVoltar={p.aoVoltar}
              titulo={t('nos_titulo')}
              acoes={podeEscrever ? [{ icone: 'mais', rotulo: t('capsulas_escrever'), aoPremir: p.aoEscrever }] : []}
            />
            <Titulo titulo={t('capsulas_titulo')} subtitulo={t('capsulas_subtitulo')} />
            {p.erro ? <ErroCarregar texto={p.erro} aoTentar={p.aoRecarregar} /> : null}
            {/* Sem par não há a quem escrever: explica-se porquê e convida-se. */}
            {!p.par && !p.fechado ? (
              <>
                <Cartao testID="capsulas-sem-par">
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.m }}>
                    <IconeCaixa nome="envelope" testID="ic-sem-par" />
                    <View style={{ flex: 1, gap: esp.xs }}>
                      <Text accessibilityRole="header" style={{ ...tipo.secao, color: c.texto }}>
                        {t('capsulas_sem_par_titulo')}
                      </Text>
                      <Text style={{ ...tipo.subtitulo, color: c.suave }}>{t('capsulas_sem_par_texto')}</Text>
                    </View>
                  </View>
                </Cartao>
                {p.codigo ? <Convite codigo={p.codigo} aoEnviar={p.aoEnviarCodigo} /> : null}
              </>
            ) : null}
          </>
        }
        vazio={
          p.aCarregar ? (
            <ActivityIndicator color={c.suave} style={{ paddingVertical: esp.xxl }} />
          ) : p.erro ? null : p.fechado ? (
            <Nota texto={t('capsulas_vazio_fechado')} />
          ) : p.par ? (
            <Vazio
              icone="envelope"
              titulo={t('capsulas_vazio_titulo')}
              texto={t('capsulas_vazio_texto', { par: p.par.nome })}
              botao={t('capsulas_vazio_botao')}
              aoNovo={p.aoEscrever}
            />
          ) : null
        }
      />
    </View>
  );
}
