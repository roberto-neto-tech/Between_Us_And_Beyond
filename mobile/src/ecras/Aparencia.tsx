// Nós → Definições → Aparência: modo e tema deste telemóvel (5.12). Liga-se ao TemaProvider (sem rede).
import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { MAX_PERSONALIZADOS, type Modo } from '../temas/TemaProvider';
import { t } from '../textos';
import { useTema, type TemaDef } from '../tema';
import { BarraVoltar, Botao, CartaoTema, Ecra, Folha, Opcoes, Titulo, type TextosMini } from '../ui';

const MODOS = [
  { valor: 'auto', texto: t('ap_auto') },
  { valor: 'claro', texto: t('ap_claro') },
  { valor: 'escuro', texto: t('ap_escuro') },
] as const;

export const TEXTOS_MINI: TextosMini = { dia: t('mini_dia'), frase: t('mini_frase'), botao: t('mini_botao') };

export type PropsAparencia = {
  aoCriar: () => void;
  aoEditar: (id: string) => void;
  aoVoltar: () => void;
  /** Só para os estados de exemplo (/dev/ecra): a confirmação de apagar já aberta. */
  apagarInicial?: string;
};

export function Aparencia(p: PropsAparencia) {
  const { c, d, temas, personalizados, temaId, modo, escuro, definirTema, definirModo, apagarPersonalizado } = useTema();
  const { esp, tipo } = d;
  const [aApagar, setAApagar] = useState<string | null>(p.apagarInicial ?? null);
  const ids = new Set(personalizados.map((x) => x.id));
  const prontos = temas.filter((x) => !ids.has(x.id));
  const meus = temas.filter((x) => ids.has(x.id));
  const cheio = personalizados.length >= MAX_PERSONALIZADOS;
  const nomeApagar = temas.find((x) => x.id === aApagar)?.nome ?? '';
  const modoMini = escuro ? 'escuro' : 'claro';

  const cartao = (tema: TemaDef, meu: boolean) => (
    <CartaoTema
      key={tema.id}
      tema={tema}
      modo={modoMini}
      textos={TEXTOS_MINI}
      ativo={tema.id === temaId}
      aoEscolher={() => void definirTema(tema.id)}
      acoes={
        meu
          ? [
              { titulo: t('ap_editar'), rotulo: t('ap_editar_rotulo', { nome: tema.nome }), aoPremir: () => p.aoEditar(tema.id), testID: `editar-${tema.id}` },
              { titulo: t('ap_apagar'), rotulo: t('ap_apagar_rotulo', { nome: tema.nome }), aoPremir: () => setAApagar(tema.id), perigo: true, testID: `apagar-${tema.id}` },
            ]
          : undefined
      }
      testID={`tema-${tema.id}`}
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra>
        <BarraVoltar rotuloVoltar={t('def_voltar')} aoVoltar={p.aoVoltar} titulo={t('def_titulo')} />
        <Titulo titulo={t('ap_titulo')} subtitulo={t('ap_subtitulo')} />
        <Opcoes<Modo> rotulo={t('ap_modo')} opcoes={MODOS} valor={modo} aoEscolher={(m) => void definirModo(m)} testID="modo" />

        <Secao titulo={t('ap_temas')}>
          <Grelha>{prontos.map((x) => cartao(x, false))}</Grelha>
        </Secao>

        <Secao titulo={t('ap_meus')}>
          {meus.length > 0 ? <Grelha>{meus.map((x) => cartao(x, true))}</Grelha> : <Text style={{ ...tipo.subtitulo, color: c.suave }}>{t('ap_meus_vazio')}</Text>}
          <View style={{ gap: esp.s }}>
            <Botao titulo={t('ap_criar')} icone="mais" variante="secundario" desativado={cheio} aoPremir={p.aoCriar} testID="criar-tema" />
            {cheio ? <Text style={{ ...tipo.ajuda, color: c.suave }}>{t('ap_limite')}</Text> : null}
          </View>
        </Secao>
      </Ecra>
      <Folha
        visivel={aApagar !== null}
        aoFechar={() => setAApagar(null)}
        icone="lixo"
        titulo={t('ap_apagar_pergunta', { nome: nomeApagar })}
        texto={t('ap_apagar_texto')}
        testID="folha-apagar-tema"
      >
        <Botao
          titulo={t('ap_apagar_sim')}
          variante="perigo"
          aoPremir={() => {
            const id = aApagar;
            setAApagar(null);
            if (id) void apagarPersonalizado(id);
          }}
          testID="confirmar-apagar-tema"
        />
        <Botao titulo={t('ap_cancelar')} variante="neutro" aoPremir={() => setAApagar(null)} />
      </Folha>
    </View>
  );
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  const { c, d } = useTema();
  return (
    <View style={{ gap: d.esp.m }}>
      <Text accessibilityRole="header" style={{ ...d.tipo.secao, color: c.texto }}>
        {titulo}
      </Text>
      {children}
    </View>
  );
}

/** Duas colunas iguais, a 12 uma da outra; os cartões da mesma linha ficam com a mesma altura. */
function Grelha({ children }: { children: ReactNode[] }) {
  const { d } = useTema();
  const linhas: ReactNode[][] = [];
  for (let i = 0; i < children.length; i += 2) linhas.push(children.slice(i, i + 2));
  return (
    <View style={{ gap: d.esp.m }}>
      {linhas.map((l, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: d.esp.m }}>
          <View style={{ flex: 1 }}>{l[0]}</View>
          <View style={{ flex: 1 }}>{l[1] ?? null}</View>
        </View>
      ))}
    </View>
  );
}
