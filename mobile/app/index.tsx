import { Text, View } from 'react-native';
import { t } from '../src/textos';
import { useTema } from '../src/tema';

export default function Inicio() {
  const { c, f } = useTema();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.fundo }}>
      <Text style={{ fontFamily: f.display, fontSize: 28, color: c.texto }}>{t('nomeApp')}</Text>
    </View>
  );
}
