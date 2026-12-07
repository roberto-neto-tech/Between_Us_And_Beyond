import { Text, View } from 'react-native';
import { t } from '../src/textos';
import { useTema } from '../src/tema';

// Cartão de exemplo: só usa as medidas e as cores do tema.
export default function Inicio() {
  const { c, d, f } = useTema();
  const { esp, raio, alt, tipo } = d;
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: esp.l, backgroundColor: c.fundo }}>
      <View
        style={{
          backgroundColor: c.cartao,
          borderRadius: raio.cartao,
          borderWidth: 1,
          borderColor: c.linha,
          padding: esp.xl,
          gap: esp.m,
        }}
      >
        <Text style={{ ...tipo.rotulo, color: c.suave }}>{t('nomeApp')}</Text>
        <Text style={{ ...tipo.titulo, color: c.texto }}>{t('nomeApp')}</Text>
        <Text style={{ ...tipo.mao, color: c.destaqueTexto }}>{t('nomeApp')}</Text>
        <View style={{ flexDirection: 'row', gap: esp.s, alignItems: 'center' }}>
          <View style={{ width: alt.avatar, height: alt.avatar, borderRadius: raio.chip, backgroundColor: c.eu }} />
          <View style={{ width: alt.avatar, height: alt.avatar, borderRadius: raio.chip, backgroundColor: c.par }} />
        </View>
        <View
          style={{
            height: alt.botao,
            borderRadius: raio.botao,
            backgroundColor: c.destaque,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontFamily: f.b, fontSize: 15, color: c.sobreDestaque }}>{t('nomeApp')}</Text>
        </View>
      </View>
    </View>
  );
}
