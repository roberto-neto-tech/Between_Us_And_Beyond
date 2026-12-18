import AsyncStorage from '@react-native-async-storage/async-storage';
import { screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { gerarTema, TemaForcado, useTema } from '../tema';
import { montar } from './testUtil';

function Sonda() {
  const { temaId, escuro, c } = useTema();
  return <Text>{`${temaId}|${escuro}|${c.fundo}`}</Text>;
}

describe('TemaForcado', () => {
  it('força tema e modo sem guardar', async () => {
    await montar(<Sonda />, 'salvia', 'escuro');
    expect(await screen.findByText('salvia|true|#101412')).toBeTruthy();
    expect(await AsyncStorage.getItem('tema.v1')).toBeNull();
  });

  it('id desconhecido mantém o tema atual', async () => {
    await montar(<Sonda />, 'xpto', 'claro');
    expect(await screen.findByText('linho|false|#FBF8F4')).toBeTruthy();
  });
});

describe('TemaForcado com um tema dado', () => {
  it('usa o tema dado (ex.: personalizado ainda por guardar)', async () => {
    const tema = gerarTema({ id: 'novo', nome: 'Novo', base: 'neutra', destaque: '#336699', eu: '#336699', par: '#CC3366' });
    await montar(
      <TemaForcado tema={tema} modo="escuro">
        <Sonda />
      </TemaForcado>,
    );
    expect(await screen.findByText('novo|true|#121212')).toBeTruthy();
  });
});
