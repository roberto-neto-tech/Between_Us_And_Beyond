// Detalhe de um momento (só apresentação): galeria, título, data, local, quem guardou e o texto.
// Editar e apagar só para quem o criou; apagar pede confirmação numa folha, no próprio ecrã.
import { useState } from 'react';
import { ActivityIndicator, Text, View, type ImageSourcePropType } from 'react-native';
import type { Momento as TipoMomento } from '../api';
import { diaPorExtenso } from '../lib/datas';
import { Galeria } from '../momentos/Galeria';
import { t } from '../textos';
import { useTema } from '../tema';
import { Avatar, BarraVoltar, Botao, Chip, Ecra, Folha, Icone, Titulo, type NomeIcone } from '../ui';
import { ErroGeral } from './comum';

export type PropsMomento = {
  /** null: não existe (ou ainda está a carregar, com `aCarregar`). */
  momento: TipoMomento | null;
  aCarregar: boolean;
  /** Fui eu que o guardei (e o espaço não está fechado): posso editar e apagar. */
  podeMexer: boolean;
  /** Quem o guardou: nome para o texto, `eu`/`par` para o avatar. */
  autor: { nome: string; quem: 'eu' | 'par' };
  /** Uma fonte por foto (null enquanto não há URL). */
  fontes: (ImageSourcePropType | null)[];
  aoVoltar: () => void;
  aoEditar: () => void;
  /** Apaga; rejeita se falhar (a folha mostra o erro e fica aberta). */
  aoApagar: () => Promise<void>;
  /** Traduz o erro de apagar num texto. */
  erroDe: (e: unknown) => string;
  /** Texto quando não há momento (por defeito, "já não existe"). */
  semMomento?: string;
  /** Só para os estados de exemplo (/dev/ecra): folha de confirmação já aberta. */
  confirmarInicial?: boolean;
};

export function Momento(p: PropsMomento) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const [confirmar, setConfirmar] = useState(p.confirmarInicial ?? false);
  const [aApagar, setAApagar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const m = p.momento;

  const apagar = async () => {
    if (aApagar) return;
    setAApagar(true);
    setErro(null);
    try {
      await p.aoApagar();
      setConfirmar(false);
    } catch (e) {
      setErro(p.erroDe(e));
    } finally {
      setAApagar(false);
    }
  };

  const barra = (
    <BarraVoltar
      rotuloVoltar={t('momentos_voltar')}
      aoVoltar={p.aoVoltar}
      titulo={t('momentos_titulo')}
      acoes={m && p.podeMexer ? [{ icone: 'editar', rotulo: t('momentos_editar'), aoPremir: p.aoEditar }] : []}
    />
  );
  if (!m) {
    return (
      <Ecra>
        {barra}
        {p.aCarregar ? (
          <ActivityIndicator color={c.suave} style={{ paddingVertical: esp.xxl }} />
        ) : (
          <Text style={{ ...tipo.paragrafo, color: c.suave, textAlign: 'center', paddingVertical: esp.xxl }}>{p.semMomento ?? t('momentos_nao_existe')}</Text>
        )}
      </Ecra>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra>
        {barra}
        <Galeria fontes={p.fontes} testID="galeria" />
        <View style={{ gap: esp.m }}>
          {m.categoria ? <Chip texto={m.categoria} variante="neutro" testID="categoria" /> : null}
          <Titulo titulo={m.titulo} />
          <View style={{ gap: esp.s }}>
            <Detalhe icone="calendario" texto={diaPorExtenso(m.dia)} />
            {m.local ? <Detalhe icone="local" texto={m.local} /> : null}
          </View>
        </View>
        {m.texto ? <Text style={{ ...tipo.paragrafo, color: c.texto }}>{m.texto}</Text> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.s, paddingTop: esp.l, borderTopWidth: 1, borderTopColor: c.linha }}>
          <Avatar nome={p.autor.nome || '?'} quem={p.autor.quem} />
          <Text style={{ ...tipo.subtitulo, color: c.suave, flexShrink: 1 }}>
            {p.autor.quem === 'eu' ? t('momentos_por_mim') : p.autor.nome ? t('momentos_por', { nome: p.autor.nome }) : t('momentos_por_par')}
          </Text>
        </View>
        {p.podeMexer ? (
          <View style={{ paddingTop: esp.s }}>
            <Botao titulo={t('momentos_apagar')} icone="lixo" variante="perigo" aoPremir={() => setConfirmar(true)} testID="apagar" />
          </View>
        ) : null}
      </Ecra>
      <Folha
        visivel={confirmar}
        aoFechar={() => {
          if (!aApagar) setConfirmar(false);
        }}
        icone="lixo"
        titulo={t('momentos_apagar_pergunta')}
        texto={t('momentos_apagar_texto')}
        testID="folha-apagar"
      >
        <Botao titulo={t('momentos_apagar_sim')} variante="perigo" aCarregar={aApagar} aoPremir={() => void apagar()} testID="confirmar-apagar" />
        <Botao titulo={t('momentos_cancelar')} variante="neutro" desativado={aApagar} aoPremir={() => setConfirmar(false)} />
        <ErroGeral texto={erro} />
      </Folha>
    </View>
  );
}

/** Ícone pequeno numa caixa da altura da linha (centrado por flex) e o texto ao lado. */
function Detalhe({ icone, texto }: { icone: NomeIcone; texto: string }) {
  const { c, d } = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: d.esp.s }}>
      <View testID={`ic-${icone}`} style={{ width: d.icone.p, height: d.tipo.nota.lineHeight, alignItems: 'center', justifyContent: 'center' }}>
        <Icone nome={icone} tamanho={d.icone.p} cor={c.suave} />
      </View>
      <Text style={{ ...d.tipo.nota, color: c.texto, flexShrink: 1 }}>{texto}</Text>
    </View>
  );
}
