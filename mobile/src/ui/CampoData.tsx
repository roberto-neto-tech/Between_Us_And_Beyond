import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Platform, Pressable, Text, View } from 'react-native';
import { lerData, mascaraData } from '../lib/datas';
import { t } from '../textos';
import { useTema } from '../tema';
import { BotaoIcone } from './BotaoIcone';
import { Campo } from './Campo';
import { Icone } from './Icone';

type Props = {
  rotulo: string;
  /** Texto do campo, DD/MM/AAAA (ler com `lerData`). */
  valor: string;
  aoMudar: (texto: string) => void;
  erro?: string | null;
  ajuda?: string | null;
  /** Campo opcional: com data escolhida, mostra um botão para a tirar (o calendário nativo não tem "vazio"). */
  opcional?: boolean;
  testID?: string;
};

/** "DD/MM/AAAA" -> Date ao meio-dia local (sem saltos de dia por causa do fuso); null se não for data. */
export function dataDoCampo(texto: string): Date | null {
  const iso = lerData(texto);
  if (!iso) return null;
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d, 12);
}

/** Date -> "DD/MM/AAAA" (dia local). */
export function campoDaData(data: Date): string {
  const dd = String(data.getDate()).padStart(2, '0');
  const mm = String(data.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${data.getFullYear()}`;
}

/**
 * Campo de data. No iOS e no Android escolhe-se num calendário nativo (o da Apple e o do Material 3);
 * na web escreve-se (DD/MM/AAAA). O valor é sempre o mesmo texto DD/MM/AAAA.
 */
export function CampoData(p: Props) {
  return Platform.OS === 'web' ? <CampoDataTexto {...p} /> : <CampoDataNativo {...p} />;
}

/** Campo de data escrito à mão (DD/MM/AAAA): teclado numérico e as barras postas sozinhas. */
export function CampoDataTexto({ rotulo, valor, aoMudar, erro, ajuda, testID }: Props) {
  return (
    <Campo
      rotulo={rotulo}
      valor={valor}
      aoMudar={(s) => aoMudar(mascaraData(s))}
      placeholder="DD/MM/AAAA"
      keyboardType="number-pad"
      maxLength={10}
      erro={erro}
      ajuda={ajuda}
      testID={testID}
    />
  );
}

/** Calendário nativo, com o aspeto de um `Campo` (rótulo por cima, caixa de 48, erro por baixo). */
function CampoDataNativo({ rotulo, valor, aoMudar, erro, ajuda, opcional, testID }: Props) {
  const { c, d, escuro } = useTema();
  const { esp, raio, alt, tipo } = d;
  const data = dataDoCampo(valor);
  const ios = Platform.OS === 'ios';

  const escolher = (e: DateTimePickerEvent, nova?: Date) => {
    if (e.type === 'set' && nova) aoMudar(campoDaData(nova));
  };
  const abrir = () => {
    // iOS: sem data ainda, o 1.º toque põe hoje e mostra o calendário compacto da Apple.
    if (ios) return aoMudar(campoDaData(new Date()));
    DateTimePickerAndroid.open({
      value: data ?? new Date(),
      mode: 'date',
      design: 'material',
      title: rotulo,
      onChange: escolher,
    });
  };

  const caixa = {
    height: alt.botao,
    borderRadius: raio.botao,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: erro ? c.perigo : c.linhaForte,
    backgroundColor: c.cartao,
    paddingHorizontal: esp.l,
    flexDirection: 'row',
    alignItems: 'center',
    gap: esp.s,
    flex: 1,
  } as const;

  return (
    <View style={{ gap: esp.s }}>
      <Text style={{ ...tipo.corpoP, color: c.texto }}>{rotulo}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.s }}>
        {ios && data ? (
          // O botão compacto da Apple abre o calendário por cima; o resto da caixa não faz nada.
          <View style={caixa}>
            <DateTimePicker
              testID={testID}
              accessibilityLabel={rotulo}
              value={data}
              mode="date"
              display="compact"
              locale="pt-PT"
              accentColor={c.destaqueTexto}
              themeVariant={escuro ? 'dark' : 'light'}
              onChange={escolher}
              style={{ marginLeft: -esp.s }}
            />
          </View>
        ) : (
          <Pressable
            testID={testID}
            accessibilityRole="button"
            accessibilityLabel={rotulo}
            accessibilityValue={{ text: valor || t('campo_data_escolher') }}
            accessibilityHint={erro ?? undefined}
            onPress={abrir}
            style={({ pressed }) => [caixa, pressed ? { opacity: 0.7 } : null]}
          >
            <Text
              style={{
                ...tipo.corpo,
                color: valor ? c.texto : c.suave,
                flex: 1,
              }}
            >
              {valor || t('campo_data_escolher')}
            </Text>
            <Icone nome="calendario" tamanho={d.icone.p} cor={c.suave} />
          </Pressable>
        )}
        {opcional && valor ? (
          <BotaoIcone
            icone="fechar"
            variante="suave"
            rotulo={t('campo_data_tirar')}
            aoPremir={() => aoMudar('')}
            testID={testID ? `${testID}-tirar` : undefined}
          />
        ) : null}
      </View>
      {erro ? (
        <Text accessibilityLiveRegion="polite" style={{ ...tipo.ajuda, color: c.perigo }}>
          {erro}
        </Text>
      ) : ajuda ? (
        <Text accessibilityLiveRegion="polite" style={{ ...tipo.ajuda, color: c.suave }}>
          {ajuda}
        </Text>
      ) : null}
    </View>
  );
}
