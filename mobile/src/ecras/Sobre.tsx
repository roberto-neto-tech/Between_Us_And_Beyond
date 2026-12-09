// Nós → Sobre (só apresentação): marca, versão, crédito e a política de privacidade.
import { Text, View } from 'react-native';
import { t } from '../textos';
import { useTema } from '../tema';
import { BarraVoltar, Cartao, Ecra, Linha, Marca, Titulo } from '../ui';

export type PropsSobre = {
  versao: string;
  /** Sem ligação (ainda não publicada), a linha diz "Em breve" e não se toca. */
  aoPrivacidade: (() => void) | null;
  aoVoltar: () => void;
};

export function Sobre({ versao, aoPrivacidade, aoVoltar }: PropsSobre) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra>
        <BarraVoltar rotuloVoltar={t('nos_voltar')} aoVoltar={aoVoltar} titulo={t('nos_titulo')} />
        <View style={{ gap: esp.l, paddingTop: esp.l }}>
          <Marca />
          <Titulo titulo={t('nomeApp')} subtitulo={t('sobre_subtitulo')} centrado />
        </View>
        <Cartao semPadding estilo={{ paddingHorizontal: esp.l }}>
          <Linha titulo={t('sobre_versao')} valor={versao} />
          {aoPrivacidade ? (
            <Linha titulo={t('sobre_privacidade')} aoPremir={aoPrivacidade} separador testID="privacidade" />
          ) : (
            <Linha titulo={t('sobre_privacidade')} valor={t('sobre_em_breve')} separador testID="privacidade" />
          )}
        </Cartao>
        <Text style={{ ...tipo.corpoP, color: c.suave, textAlign: 'center' }}>{t('sobre_credito')}</Text>
      </Ecra>
    </View>
  );
}
