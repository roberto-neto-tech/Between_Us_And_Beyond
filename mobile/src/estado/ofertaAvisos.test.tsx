import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { montar } from '../ui/testUtil';
import { chaveOferta, decidirOferta, reregistarSeAceite, useOfertaAvisos } from './ofertaAvisos';

const mockSessao = { userId: 'u1' as string | null };
jest.mock('./sessao', () => ({ useSessao: () => ({ userId: mockSessao.userId, carregando: false }) }));
const CHAVE = chaveOferta('u1');

const mockAv = { disponivel: true, permissao: false, pedir: jest.fn() };
jest.mock('../lib/avisos', () => ({
  avisosDisponiveis: () => mockAv.disponivel,
  permissaoDada: async () => mockAv.permissao,
  pedirPermissaoERegistar: (...a: unknown[]) => mockAv.pedir(...a),
}));

describe('decidirOferta', () => {
  it('sem avisos neste aparelho → nada (fica por oferecer)', () => {
    expect(decidirOferta({ disponivel: false, oferecido: false, permissao: false })).toBe('nada');
  });
  it('já oferecido → nada', () => {
    expect(decidirOferta({ disponivel: true, oferecido: true, permissao: false })).toBe('nada');
    expect(decidirOferta({ disponivel: true, oferecido: true, permissao: true })).toBe('nada');
  });
  it('permissão já dada (ex.: noutra conta) → registar sem perguntar', () => {
    expect(decidirOferta({ disponivel: true, oferecido: false, permissao: true })).toBe('registar');
  });
  it('primeira vez → perguntar', () => {
    expect(decidirOferta({ disponivel: true, oferecido: false, permissao: false })).toBe('perguntar');
  });
});

function Ecra() {
  const oferta = useOfertaAvisos();
  return (
    <>
      <Text onPress={() => void oferta.oferecer()}>oferecer</Text>
      {oferta.folha}
    </>
  );
}
// Como a Task 11 depois de gravar: chama oferecer() e espera que acabe.
const oferecer = (vezes = 1) =>
  act(async () => {
    for (let i = 0; i < vezes; i++) fireEvent.press(screen.getByText('oferecer'));
    await new Promise((r) => setTimeout(r, 0));
  });

describe('useOfertaAvisos', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    mockAv.disponivel = true;
    mockAv.permissao = false;
    mockAv.pedir.mockReset().mockResolvedValue('ok');
    mockSessao.userId = 'u1';
  });

  it('mostra a folha só uma vez (guardado no aparelho)', async () => {
    await montar(<Ecra />);
    expect(screen.queryByText('Queres saber quando o teu par escrever?')).toBeNull();
    await oferecer();
    expect(await screen.findByText('Queres saber quando o teu par escrever?')).toBeTruthy();
    expect(await AsyncStorage.getItem(CHAVE)).toBe('perguntado');
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Agora não' })));
    await waitFor(() => expect(screen.queryByText('Queres saber quando o teu par escrever?')).toBeNull());
    expect(mockAv.pedir).not.toHaveBeenCalled();
    await oferecer();
    expect(screen.queryByText('Queres saber quando o teu par escrever?')).toBeNull();
  });

  it('"Sim, avisa-me" fecha a folha e pede a permissão', async () => {
    await montar(<Ecra />);
    await oferecer();
    await act(async () => fireEvent.press(await screen.findByRole('button', { name: 'Sim, avisa-me' })));
    expect(mockAv.pedir).toHaveBeenCalledTimes(1);
    expect(await AsyncStorage.getItem(CHAVE)).toBe('aceite');
    await waitFor(() => expect(screen.queryByText('Queres saber quando o teu par escrever?')).toBeNull());
  });

  it('sem avisos neste aparelho não mostra nada nem marca como oferecido', async () => {
    mockAv.disponivel = false;
    await montar(<Ecra />);
    await oferecer();
    expect(screen.queryByText('Queres saber quando o teu par escrever?')).toBeNull();
    expect(await AsyncStorage.getItem(CHAVE)).toBeNull();
  });

  it('com a permissão já dada regista sem perguntar', async () => {
    mockAv.permissao = true;
    await montar(<Ecra />);
    await oferecer();
    expect(screen.queryByText('Queres saber quando o teu par escrever?')).toBeNull();
    expect(mockAv.pedir).toHaveBeenCalledTimes(1);
    expect(await AsyncStorage.getItem(CHAVE)).toBe('aceite');
  });

  it('chamadas seguidas (antes de gravar) mostram a folha uma só vez', async () => {
    await montar(<Ecra />);
    await oferecer(2);
    expect(screen.getAllByText('Queres saber quando o teu par escrever?')).toHaveLength(1);
  });

  it('noutra conta no mesmo aparelho volta a perguntar', async () => {
    await AsyncStorage.setItem(chaveOferta('outra'), 'perguntado');
    await montar(<Ecra />);
    await oferecer();
    expect(await screen.findByText('Queres saber quando o teu par escrever?')).toBeTruthy();
  });

  it('sem sessão não faz nada', async () => {
    mockSessao.userId = null;
    await montar(<Ecra />);
    await oferecer();
    expect(screen.queryByText('Queres saber quando o teu par escrever?')).toBeNull();
  });
});

describe('reregistarSeAceite', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    mockAv.disponivel = true;
    mockAv.permissao = true;
    mockAv.pedir.mockReset().mockResolvedValue('ok');
  });

  it('só regista se esta conta aceitou e a permissão continua dada', async () => {
    await expect(reregistarSeAceite('u1', () => true)).resolves.toBe(false);
    await AsyncStorage.setItem(chaveOferta('u1'), 'perguntado');
    await expect(reregistarSeAceite('u1', () => true)).resolves.toBe(false);
    await AsyncStorage.setItem(chaveOferta('u1'), 'aceite');
    mockAv.permissao = false;
    await expect(reregistarSeAceite('u1', () => true)).resolves.toBe(false);
    expect(mockAv.pedir).not.toHaveBeenCalled();
    mockAv.permissao = true;
    await expect(reregistarSeAceite('u1', () => true)).resolves.toBe(true);
    expect(mockAv.pedir).toHaveBeenCalledWith({ continuar: expect.any(Function) });
  });

  it('se a sessão terminar a meio, não regista', async () => {
    await AsyncStorage.setItem(chaveOferta('u1'), 'aceite');
    await expect(reregistarSeAceite('u1', () => false)).resolves.toBe(false);
    expect(mockAv.pedir).not.toHaveBeenCalled();
  });

  it('a permissão do sistema sozinha não chega (outra conta aceitou)', async () => {
    await AsyncStorage.setItem(chaveOferta('outra'), 'aceite');
    await expect(reregistarSeAceite('u1', () => true)).resolves.toBe(false);
  });
});
