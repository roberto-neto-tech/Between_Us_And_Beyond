import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Text } from 'react-native';
import { TemaProvider, useTema } from './TemaProvider';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));

type Ctx = ReturnType<typeof useTema>;
const ref: { v?: Ctx } = {};
function C(): Ctx {
  if (!ref.v) throw new Error('sem contexto');
  return ref.v;
}
function Sonda({ aoMudar }: { aoMudar: (v: Ctx) => void }) {
  const v = useTema();
  useEffect(() => aoMudar(v));
  return <Text>{v.temaId}</Text>;
}
const montar = async () =>
  await render(
    <TemaProvider>
      <Sonda aoMudar={(v) => {
          ref.v = v;
        }} />
    </TemaProvider>,
  );
const pers = (n: number) => ({ id: `p${n}`, nome: `T${n}`, base: 'quente' as const, destaque: '#336699', eu: '#336699', par: '#CC3366' });

beforeEach(async () => {
  ref.v = undefined;
  await AsyncStorage.clear();
});

describe('TemaProvider', () => {
  it('por defeito é linho e modo auto', async () => {
    const r = await montar();
    await waitFor(() => expect(C().temaId).toBe('linho'));
    expect(C().modo).toBe('auto');
    await r.unmount();
  });

  it('definirTema persiste e sobrevive a remontar', async () => {
    const r = await montar();
    await act(async () => {
      await C().definirTema('salvia');
    });
    expect(C().temaId).toBe('salvia');
    expect(JSON.parse((await AsyncStorage.getItem('tema.v1'))!).id).toBe('salvia');
    await r.unmount();
    await montar();
    await waitFor(() => expect(C().temaId).toBe('salvia'));
  });

  it('definirModo escuro dá cores escuras', async () => {
    await montar();
    await act(async () => {
      await C().definirModo('escuro');
    });
    expect(C().escuro).toBe(true);
    expect(C().c.fundo).toBe('#141210');
  });

  it('recusa o 6.º personalizado', async () => {
    await montar();
    const res: boolean[] = [];
    for (let i = 1; i <= 6; i++) {
      await act(async () => {
        res.push(await C().guardarPersonalizado(pers(i)));
      });
    }
    expect(res).toEqual([true, true, true, true, true, false]);
    expect(C().temas.length).toBe(3 + 5);
  });

  it('apagar o ativo volta a linho', async () => {
    await montar();
    await act(async () => {
      await C().guardarPersonalizado(pers(1));
      await C().definirTema('p1');
    });
    expect(C().temaId).toBe('p1');
    await act(async () => {
      await C().apagarPersonalizado('p1');
    });
    expect(C().temaId).toBe('linho');
  });

  it('não mostra nada antes de ler o armazenamento e depois mostra logo o tema guardado', async () => {
    await AsyncStorage.setItem('tema.v1', JSON.stringify({ id: 'salvia', modo: 'escuro', personalizados: [] }));
    let libertar: (v: string | null) => void = () => {};
    (AsyncStorage.getItem as jest.Mock).mockImplementationOnce(
      () => new Promise<string | null>((r) => (libertar = r)),
    );
    const vistos: string[] = [];
    await render(
      <TemaProvider>
        <Sonda
          aoMudar={(v) => {
            vistos.push(v.temaId);
          }}
        />
      </TemaProvider>,
    );
    expect(vistos).toEqual([]);
    expect(screen.queryByText('salvia')).toBeNull();
    await act(async () => {
      libertar(JSON.stringify({ id: 'salvia', modo: 'escuro', personalizados: [] }));
    });
    await waitFor(() => expect(vistos.length).toBeGreaterThan(0));
    expect(vistos[0]).toBe('salvia');
  });

  it('descarta personalizados inválidos sem rebentar', async () => {
    const bom = pers(1);
    await AsyncStorage.setItem(
      'tema.v1',
      JSON.stringify({
        id: 'p1',
        modo: 'auto',
        personalizados: [
          bom,
          { ...pers(2), destaque: 'azul' },
          { ...pers(3), base: 'tropical' },
          { id: 'p4' },
          null,
          'lixo',
        ],
      }),
    );
    await montar();
    await waitFor(() => expect(C().temaId).toBe('p1'));
    expect(C().personalizados).toEqual([bom]);
    expect(C().temas.length).toBe(4);
  });

  it('descarta personalizados com nome vazio ou com mais de 20 letras', async () => {
    const vinte = { ...pers(1), nome: 'A'.repeat(20) };
    await AsyncStorage.setItem(
      'tema.v1',
      JSON.stringify({ id: 'linho', modo: 'auto', personalizados: [vinte, { ...pers(2), nome: 'A'.repeat(21) }, { ...pers(3), nome: '   ' }] }),
    );
    await montar();
    await waitFor(() => expect(C().personalizados).toEqual([vinte]));
  });

  it('armazenamento estragado usa o tema por defeito', async () => {
    await AsyncStorage.setItem('tema.v1', '{lixo');
    await montar();
    await waitFor(() => expect(C().temaId).toBe('linho'));
  });
});
