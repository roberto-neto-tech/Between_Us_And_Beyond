// Provisório para os passos que chegam na Task 14 ("Sair do espaço", "Apagar a minha conta").
import { Text, View } from 'react-native';
import { t } from '../textos';
import { useTema } from '../tema';
import { BarraVoltar, Ecra, Titulo } from '../ui';

export function EmBreve({ titulo, aoVoltar }: { titulo: string; aoVoltar: () => void }) {
  const { c, d } = useTema();
  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Ecra>
        <BarraVoltar rotuloVoltar={t('def_voltar')} aoVoltar={aoVoltar} titulo={t('def_titulo')} />
        <Titulo titulo={titulo} />
        <Text style={{ ...d.tipo.paragrafo, color: c.suave }}>{t('breve_texto')}</Text>
      </Ecra>
    </View>
  );
}
