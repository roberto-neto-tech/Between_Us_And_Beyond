import AsyncStorage from '@react-native-async-storage/async-storage';
import { apagarRascunho, chaveRascunho, definirDonoRascunho, guardarRascunho, lerRascunho } from './rascunho';

beforeEach(async () => {
  await AsyncStorage.clear();
  definirDonoRascunho('u1');
});

describe('rascunho', () => {
  it('chave por conta e por dia: rascunho:{userId}:{dia}', () => {
    expect(chaveRascunho('u1', '2026-12-08')).toBe('rascunho:u1:2026-12-08');
  });

  it('guarda, lê e apaga o rascunho de um dia', async () => {
    expect(await lerRascunho('2026-12-08')).toBeNull();
    await guardarRascunho('2026-12-08', 'o teu riso');
    expect(await AsyncStorage.getItem('rascunho:u1:2026-12-08')).toBe('o teu riso');
    expect(await lerRascunho('2026-12-08')).toBe('o teu riso');
    await apagarRascunho('2026-12-08');
    expect(await lerRascunho('2026-12-08')).toBeNull();
  });

  it('outra conta no mesmo aparelho não vê o rascunho', async () => {
    await guardarRascunho('2026-12-08', 'só meu');
    definirDonoRascunho('u2');
    expect(await lerRascunho('2026-12-08')).toBeNull();
  });

  it('texto vazio (só espaços) apaga o rascunho', async () => {
    await guardarRascunho('2026-12-08', 'algo');
    await guardarRascunho('2026-12-08', '   ');
    expect(await lerRascunho('2026-12-08')).toBeNull();
  });

  it('sem conta não guarda nada', async () => {
    definirDonoRascunho(null);
    await guardarRascunho('2026-12-08', 'algo');
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
    expect(await lerRascunho('2026-12-08')).toBeNull();
  });

  it('erros do armazenamento não rebentam', async () => {
    const g = jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('x'));
    expect(await lerRascunho('2026-12-08')).toBeNull();
    g.mockRestore();
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('x'));
    await expect(guardarRascunho('2026-12-08', 'a')).resolves.toBeUndefined();
  });
});
