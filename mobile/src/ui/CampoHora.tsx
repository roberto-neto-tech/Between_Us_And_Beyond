import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Platform, Pressable, Text, View } from 'react-native';
import { lerHora, mascaraHora } from '../lib/datas';
import { useTema } from '../tema';
import { Campo } from './Campo';
import { Icone } from './Icone';

type Props = {
  rotulo: string;
  /** Texto do campo, HH:MM (ler com `lerHora`). */
  valor: string;
  aoMudar: (texto: string) => void;
  erro?: string | null;
  ajuda?: string | null;
  testID?: string;
};

/** Hora por defeito quando o campo ainda não tem uma válida. */
const HORA_PADRAO = '21:00';

/** "HH:MM" -> Date de hoje a essa hora (local); sem hora válida, as 21:00. */
export function horaDoCampo(texto: string): Date {
  const [h, m] = (lerHora(texto) ?? HORA_PADRAO).split(':').map(Number);
  const x = new Date();
  x.setHours(h, m, 0, 0);
  return x;
}

/** Date -> "HH:MM" (hora local). */
export function campoDaHora(data: Date): string {
  return `${String(data.getHours()).padStart(2, '0')}:${String(data.getMinutes()).padStart(2, '0')}`;
}

/**
 * Campo de hora. No iOS escolhe-se na roda da Apple (dentro da folha); no Android, no relógio do
 * Material 3; na web escreve-se (HH:MM). O valor é sempre o mesmo texto HH:MM, a 24 horas.
 */
export function CampoHora(p: Props) {
  if (Platform.OS === 'web') return <CampoHoraTexto {...p} />;
  return Platform.OS === 'ios' ? <CampoHoraIos {...p} /> : <CampoHoraAndroid {...p} />;
}

/** Campo de hora escrito à mão (HH:MM): teclado numérico e os dois pontos postos sozinhos. */
export function CampoHoraTexto({ rotulo, valor, aoMudar, erro, ajuda, testID }: Props) {
  return (
    <Campo
      rotulo={rotulo}
      valor={valor}
      aoMudar={(s) => aoMudar(mascaraHora(s))}
      placeholder="21:00"
      keyboardType="number-pad"
      maxLength={5}
      erro={erro}
      ajuda={ajuda}
      testID={testID}
    />
  );
}

const escolher = (aoMudar: (s: string) => void) => (e: DateTimePickerEvent, nova?: Date) => {
  if (e.type === 'set' && nova) aoMudar(campoDaHora(nova));
};

/** Roda de horas da Apple (24 h), centrada na folha, com o rótulo por cima. */
function CampoHoraIos({ rotulo, valor, aoMudar, erro, ajuda, testID }: Props) {
  const { c, d, escuro } = useTema();
  return (
    <View style={{ gap: d.esp.s }}>
      <Text style={{ ...d.tipo.corpoP, color: c.texto }}>{rotulo}</Text>
      <DateTimePicker
        testID={testID}
        accessibilityLabel={rotulo}
        value={horaDoCampo(valor)}
        mode="time"
        display="spinner"
        locale="pt-PT"
        is24Hour
        textColor={c.texto}
        themeVariant={escuro ? 'dark' : 'light'}
        onChange={escolher(aoMudar)}
        style={{ alignSelf: 'center' }}
      />
      <Rodape erro={erro} ajuda={ajuda} />
    </View>
  );
}

/** Caixa com a hora; tocar abre o relógio do Material 3 (24 h). */
function CampoHoraAndroid({ rotulo, valor, aoMudar, erro, ajuda, testID }: Props) {
  const { c, d } = useTema();
  const { esp, raio, alt, tipo } = d;
  const abrir = () =>
    DateTimePickerAndroid.open({ value: horaDoCampo(valor), mode: 'time', is24Hour: true, design: 'material', title: rotulo, onChange: escolher(aoMudar) });
  const mostrar = lerHora(valor) ?? HORA_PADRAO;
  return (
    <View style={{ gap: esp.s }}>
      <Text style={{ ...tipo.corpoP, color: c.texto }}>{rotulo}</Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={rotulo}
        accessibilityValue={{ text: mostrar }}
        accessibilityHint={erro ?? undefined}
        onPress={abrir}
        style={({ pressed }) => ({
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
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Text style={{ ...tipo.corpo, color: c.texto, flex: 1 }}>{mostrar}</Text>
        <Icone nome="sino" tamanho={d.icone.p} cor={c.suave} />
      </Pressable>
      <Rodape erro={erro} ajuda={ajuda} />
    </View>
  );
}

function Rodape({ erro, ajuda }: { erro?: string | null; ajuda?: string | null }) {
  const { c, d } = useTema();
  if (!erro && !ajuda) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={{ ...d.tipo.ajuda, color: erro ? c.perigo : c.suave }}>
      {erro ?? ajuda}
    </Text>
  );
}
