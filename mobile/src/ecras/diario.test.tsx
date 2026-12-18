// Ecrã da rota app/(tabs)/diario.tsx com a `api` falsa (o teste fica fora de app/ para não virar rota).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';
import DiarioRota from '../../app/(tabs)/diario';
import type { Espaco, Perfil } from '../api';
import { hojeLocal } from '../lib/datas';
import { definirDonoRascunho, guardarRascunho, lerRascunho } from '../lib/rascunho';
import { montar } from '../ui/testUtil';

jest.mock('../api', () => {
  const real = jest.requireActual('../api');
  return { ...real, api: { diasDiario: jest.fn(), escreverDiario: jest.fn(), diasJuntos: jest.fn() } };
});
jest.mock('../estado/sessao', () => ({ useSessao: () => ({ userId: 'u1', carregando: false }) }));
jest.mock('../lib/avisos', () => ({ aoAtualizarDiario: () => () => {} }));
const mockOferecer = jest.fn(async () => {});
jest.mock('../estado/ofertaAvisos', () => ({ useOfertaAvisos: () => ({ oferecer: mockOferecer, folha: null }) }));

const perfil = (nome: string, tratamento: Perfil['tratamento']): Perfil => ({
  userId: nome,
  nome,
  tratamento,
  fuso: 'Europe/Lisbon',
  lembreteAtivo: true,
  lembreteHora: '21:00',
});
const espaco: Espaco = {
  id: 'e1',
  codigo: 'K7MQ2P',
  inicioRelacao: null,
  fechado: false,
  plano: 'gratis',
  nome: 'Nosso Caminho',
  iconeEmoji: null,
  iconeCor: null,
  iconeFoto: null,
};
const mockEspaco = { espaco, eu: perfil('Roberto', 'ele'), par: perfil('Marina', 'ela') as Perfil | null, recarregar: jest.fn(), erro: null };
jest.mock('../estado/espaco', () => ({ useEspaco: () => mockEspaco }));

const { api } = jest.requireMock('../api') as { api: { diasDiario: jest.Mock; escreverDiario: jest.Mock; diasJuntos: jest.Mock } };

afterEach(() => {
  jest.restoreAllMocks();
});

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockEspaco.par = perfil('Marina', 'ela');
  api.diasDiario.mockResolvedValue([]);
  api.diasJuntos.mockResolvedValue(128);
});

describe('Diário', () => {
  it('cabeçalho, título e dias escritos juntos', async () => {
    await montar(<DiarioRota />);
    expect(await screen.findByRole('header', { name: 'Diário a dois' })).toBeTruthy();
    expect(await screen.findByText('128 dias escritos juntos')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Escrever' })).toBeTruthy();
    // O cartão de hoje também tem a sua ação, com o dia no rótulo.
    expect(screen.getByRole('button', { name: /^Escrever: Hoje/ })).toBeTruthy();
  });

  it('rascunho_sobrevive_a_erro', async () => {
    api.escreverDiario.mockRejectedValue(new TypeError('Network request failed'));
    await montar(<DiarioRota />);
    await screen.findByText('128 dias escritos juntos');
    // O "+" do cabeçalho abre a folha de hoje.
    await fireEvent.press(screen.getByRole('button', { name: 'Escrever' }));
    expect(await screen.findByRole('header', { name: 'O que amaste hoje na Marina?' })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('O que amaste hoje na Marina?'), 'O teu riso ao pequeno-almoço');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Sem ligação. O teu texto ficou guardado; tenta outra vez.')).toBeTruthy();
    definirDonoRascunho('u1');
    expect(await lerRascunho(hojeLocal())).toBe('O teu riso ao pequeno-almoço');
    expect(mockOferecer).not.toHaveBeenCalled();
  });

  it('gravar com sucesso apaga o rascunho, fecha a folha e oferece os avisos', async () => {
    api.escreverDiario.mockResolvedValue(undefined);
    await montar(<DiarioRota />);
    await screen.findByText('128 dias escritos juntos');
    await fireEvent.press(screen.getByRole('button', { name: 'Escrever' }));
    await fireEvent.changeText(await screen.findByLabelText('O que amaste hoje na Marina?'), 'O teu abraço');
    api.diasDiario.mockResolvedValue([{ dia: hojeLocal(), meuTexto: 'O teu abraço', parEscreveu: false, parTexto: null, parApagado: false }]);
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(mockOferecer).toHaveBeenCalledTimes(1));
    expect(api.escreverDiario).toHaveBeenCalledWith(hojeLocal(), 'O teu abraço');
    definirDonoRascunho('u1');
    expect(await lerRascunho(hojeLocal())).toBeNull();
    expect(await screen.findByText('O teu abraço')).toBeTruthy();
  });

  it('escrever guarda o rascunho com 500 ms de espera', async () => {
    await montar(<DiarioRota />);
    await screen.findByText('128 dias escritos juntos');
    await fireEvent.press(screen.getByRole('button', { name: 'Escrever' }));
    await fireEvent.changeText(await screen.findByLabelText('O que amaste hoje na Marina?'), 'meio escrito');
    definirDonoRascunho('u1');
    expect(await lerRascunho(hojeLocal())).toBeNull();
    await act(async () => {
      await new Promise((ok) => setTimeout(ok, 600));
    });
    expect(await lerRascunho(hojeLocal())).toBe('meio escrito');
  });

  it('ao abrir, a folha usa o rascunho guardado', async () => {
    definirDonoRascunho('u1');
    await guardarRascunho(hojeLocal(), 'rascunho de ontem à noite');
    await montar(<DiarioRota />);
    await screen.findByText('128 dias escritos juntos');
    await fireEvent.press(screen.getByRole('button', { name: 'Escrever' }));
    await waitFor(() => expect(screen.getByLabelText('O que amaste hoje na Marina?').props.value).toBe('rascunho de ontem à noite'));
  });

  it('o rascunho que chega depois de se começar a escrever não apaga o que se escreveu', async () => {
    definirDonoRascunho('u1');
    await guardarRascunho(hojeLocal(), 'rascunho antigo');
    let soltar: () => void = () => {};
    // O getItem do mock já é um jest.fn: guarda-se a implementação original antes de a trocar.
    const original = (AsyncStorage.getItem as jest.Mock).getMockImplementation()!;
    // Só a leitura do rascunho fica à espera (o tema lê o armazenamento ao montar).
    jest.spyOn(AsyncStorage, 'getItem').mockImplementation((k: string) =>
      k.startsWith('rascunho:') ? new Promise((ok) => (soltar = () => void original(k).then(ok))) : original(k),
    );
    await montar(<DiarioRota />);
    await screen.findByText('128 dias escritos juntos');
    await fireEvent.press(screen.getByRole('button', { name: 'Escrever' }));
    const campo = await screen.findByLabelText('O que amaste hoje na Marina?');
    await fireEvent.changeText(campo, 'novo');
    await act(async () => {
      soltar();
      await new Promise((ok) => setTimeout(ok, 50));
    });
    expect(screen.getByLabelText('O que amaste hoje na Marina?').props.value).toBe('novo');
  });

  it('duplo toque em "Guardar" grava uma só vez', async () => {
    let soltar: () => void = () => {};
    api.escreverDiario.mockImplementation(() => new Promise<void>((ok) => (soltar = ok)));
    await montar(<DiarioRota />);
    await screen.findByText('128 dias escritos juntos');
    await fireEvent.press(screen.getByRole('button', { name: 'Escrever' }));
    await fireEvent.changeText(await screen.findByLabelText('O que amaste hoje na Marina?'), 'O teu abraço');
    const guardar = screen.getByTestId('guardar');
    // Os dois toques chegam antes de qualquer await terminar.
    await act(async () => {
      fireEvent.press(guardar);
      fireEvent.press(guardar);
    });
    await act(async () => {
      soltar();
    });
    await waitFor(() => expect(mockOferecer).toHaveBeenCalledTimes(1));
    expect(api.escreverDiario).toHaveBeenCalledTimes(1);
  });

  it('o "+" do cabeçalho diz "Editar" quando hoje já está escrito', async () => {
    api.diasDiario.mockResolvedValue([{ dia: hojeLocal(), meuTexto: 'já está', parEscreveu: false, parTexto: null, parApagado: false }]);
    await montar(<DiarioRota />);
    expect(await screen.findByRole('button', { name: 'Editar' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Escrever' })).toBeNull();
  });

  it('DiarioSemPar', async () => {
    mockEspaco.par = null;
    const partilhar = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await montar(<DiarioRota />);
    expect(await screen.findByText('Convida o teu par')).toBeTruthy();
    expect(screen.getByLabelText('Código: K 7 M Q 2 P')).toBeTruthy();
    expect(screen.queryByText(/Algo correu mal|Sem ligação/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar' }));
    expect(partilhar).toHaveBeenCalledWith({ message: 'Entra no nosso espaço na app Between Us and Beyond com o código K7MQ2P' });
  });

  it('sem par, a pergunta da folha é "O que amaste hoje?"', async () => {
    mockEspaco.par = null;
    await montar(<DiarioRota />);
    await screen.findByText('Convida o teu par');
    await fireEvent.press(screen.getByRole('button', { name: 'Escrever' }));
    expect(await screen.findByRole('header', { name: 'O que amaste hoje?' })).toBeTruthy();
  });

  it('procurar espera 300 ms e pede à api; sem resultados mostra a mensagem', async () => {
    await montar(<DiarioRota />);
    await screen.findByText('128 dias escritos juntos');
    api.diasDiario.mockClear();
    await fireEvent.changeText(screen.getByLabelText('Procurar no diário'), 'praia');
    expect(api.diasDiario).not.toHaveBeenCalled();
    await act(async () => {
      await new Promise((ok) => setTimeout(ok, 350));
    });
    expect(api.diasDiario).toHaveBeenCalledWith({ espacoId: 'e1', antes: undefined, procura: 'praia' });
    expect(await screen.findByText('Nada encontrado para «praia».')).toBeTruthy();
  });
});
