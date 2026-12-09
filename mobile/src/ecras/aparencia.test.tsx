// Nós → Definições → Aparência e o editor de temas, com o TemaProvider a sério (sem TemaForcado).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AparenciaRota from '../../app/(tabs)/nos/aparencia';
import EditorTemaRota from '../../app/(tabs)/nos/tema';
import { TemaProvider } from '../tema';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
const mockParams: { id?: string } = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));

const METRICAS = { frame: { x: 0, y: 0, width: 375, height: 812 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const montar = async (ui: ReactElement) =>
  await render(
    <SafeAreaProvider initialMetrics={METRICAS}>
      <TemaProvider>{ui}</TemaProvider>
    </SafeAreaProvider>,
  );
const guardado = async () => JSON.parse((await AsyncStorage.getItem('tema.v1')) ?? '{}');
const pers = (n: number) => ({ id: `p${n}`, nome: `Meu ${n}`, base: 'quente', destaque: '#336699', eu: '#336699', par: '#CC3366' });

beforeEach(async () => {
  jest.clearAllMocks();
  delete mockParams.id;
  await AsyncStorage.clear();
});

describe('Aparência', () => {
  it('escolher Sálvia muda o temaId (e fica marcado)', async () => {
    await montar(<AparenciaRota />);
    const linho = await screen.findByRole('radio', { name: 'Linho & Coral' });
    expect(linho).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Sálvia & Pêssego' }));
    await waitFor(async () => expect((await guardado()).id).toBe('salvia'));
    expect(screen.getByRole('radio', { name: 'Sálvia & Pêssego' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Linho & Coral' })).not.toBeChecked();
  });

  it('o modo Escuro fica guardado', async () => {
    await montar(<AparenciaRota />);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Escuro' }));
    await waitFor(async () => expect((await guardado()).modo).toBe('escuro'));
  });

  it('com 5 temas personalizados não deixa criar outro', async () => {
    await AsyncStorage.setItem('tema.v1', JSON.stringify({ id: 'linho', modo: 'auto', personalizados: [1, 2, 3, 4, 5].map(pers) }));
    await montar(<AparenciaRota />);
    expect(await screen.findByRole('button', { name: 'Criar o meu tema' })).toBeDisabled();
    expect(screen.getByText('Já tens 5 temas teus. Apaga um para criar outro.')).toBeTruthy();
  });

  it('apagar um tema pede confirmação na própria página', async () => {
    await AsyncStorage.setItem('tema.v1', JSON.stringify({ id: 'p1', modo: 'auto', personalizados: [pers(1)] }));
    await montar(<AparenciaRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar: Meu 1' }));
    expect(screen.getByText('Apagar o tema «Meu 1»?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar tema' }));
    await waitFor(async () => expect((await guardado()).personalizados).toEqual([]));
    expect((await guardado()).id).toBe('linho');
  });
});

describe('Editor de tema', () => {
  it('hexadecimal incompleto desativa "Guardar" e diz como se escreve', async () => {
    await montar(<EditorTemaRota />);
    await fireEvent.changeText(await screen.findByLabelText('Nome do tema'), 'Mar');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled();
    await fireEvent.changeText(screen.getByLabelText('Código da cor de destaque'), '#12');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    expect(screen.getByText('Escreve 6 letras ou números, assim: #E8634F.')).toBeTruthy();
  });

  it('guarda o tema novo e passa a usá-lo', async () => {
    await montar(<EditorTemaRota />);
    await fireEvent.changeText(await screen.findByLabelText('Nome do tema'), 'Mar');
    await fireEvent.press(screen.getByRole('radio', { name: 'Fria' }));
    await fireEvent.changeText(screen.getByLabelText('Código da cor de destaque'), '1e6fa8');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(async () => expect((await guardado()).personalizados).toHaveLength(1));
    const g = await guardado();
    expect(g.personalizados[0]).toMatchObject({ nome: 'Mar', base: 'fria', destaque: '#1E6FA8' });
    expect(g.id).toBe(g.personalizados[0].id);
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('sem nome não deixa guardar', async () => {
    await montar(<EditorTemaRota />);
    expect(await screen.findByRole('button', { name: 'Guardar' })).toBeDisabled();
  });
});
