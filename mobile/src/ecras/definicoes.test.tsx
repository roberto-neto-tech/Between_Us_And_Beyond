// Rotas Definições, Sobre e Espaço anterior com a `api` falsa.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import AnteriorRota from '../../app/(tabs)/nos/anterior';
import DefinicoesRota from '../../app/(tabs)/nos/definicoes';
import SobreRota from '../../app/(tabs)/nos/sobre';
import { ErroApp, type Espaco, type Perfil } from '../api';
import { montar } from '../ui/testUtil';
import { Definicoes, type PropsDefinicoes } from './Definicoes';

jest.mock('../api', () => {
  const real = jest.requireActual('../api');
  return {
    ...real,
    api: {
      atualizarLembrete: jest.fn(),
      guardarPerfil: jest.fn(),
      terminarSessao: jest.fn(),
      espacosAnteriores: jest.fn(),
      diasDiario: jest.fn(),
      diasJuntos: jest.fn(),
      momentos: jest.fn(),
      urlsFotos: jest.fn(),
    },
  };
});
jest.mock('../estado/sessao', () => ({ useSessao: () => ({ userId: 'u-roberto', carregando: false }) }));
jest.mock('../lib/avisos', () => ({ aoAtualizarDiario: () => () => {} }));
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({}) }));

const EU: Perfil = { userId: 'u-roberto', nome: 'Roberto', tratamento: 'ele', fuso: 'Europe/Lisbon', lembreteAtivo: true, lembreteHora: '21:00' };
const mockEspaco = { eu: EU, recarregar: jest.fn(async () => {}) };
jest.mock('../estado/espaco', () => ({ useEspaco: () => mockEspaco }));

const { api } = jest.requireMock('../api') as { api: Record<string, jest.Mock> };

beforeEach(() => {
  jest.clearAllMocks();
  api.atualizarLembrete.mockResolvedValue(EU);
  api.guardarPerfil.mockResolvedValue(EU);
  api.terminarSessao.mockResolvedValue(undefined);
});

describe('Definições', () => {
  it('desligar o lembrete grava (ativo=false, mesma hora)', async () => {
    await montar(<DefinicoesRota />);
    await fireEvent.press(screen.getByRole('switch', { name: 'Lembrete diário' }));
    await waitFor(() => expect(api.atualizarLembrete).toHaveBeenCalledWith(false, '21:00'));
    expect(mockEspaco.recarregar).toHaveBeenCalled();
  });

  it('se gravar o lembrete falhar, o interruptor volta atrás e diz o que fazer', async () => {
    api.atualizarLembrete.mockRejectedValue(new ErroApp('rede'));
    await montar(<DefinicoesRota />);
    await fireEvent.press(screen.getByRole('switch', { name: 'Lembrete diário' }));
    expect(await screen.findByText('Sem ligação. Tenta outra vez quando tiveres rede.')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Lembrete diário' })).toBeChecked();
  });

  it('dois toques seguidos no interruptor só gravam uma vez', async () => {
    let soltar: () => void = () => {};
    api.atualizarLembrete.mockImplementation(() => new Promise((r) => (soltar = () => r(EU))));
    await montar(<DefinicoesRota />);
    const s = screen.getByRole('switch', { name: 'Lembrete diário' });
    await fireEvent.press(s);
    await fireEvent.press(s);
    expect(api.atualizarLembrete).toHaveBeenCalledTimes(1);
    soltar();
    await waitFor(() => expect(mockEspaco.recarregar).toHaveBeenCalled());
  });

  it('o interruptor segue o perfil quando este muda (depois de recarregar)', async () => {
    const props: PropsDefinicoes = {
      nome: 'Roberto',
      tratamento: 'ele',
      lembreteAtivo: true,
      lembreteHora: '21:00',
      tema: 'Linho & Coral',
      aoGuardarPerfil: async () => {},
      aoMudarLembrete: async () => {},
      aoAparencia: () => {},
      aoParametros: () => {},
      aoTerminarSessao: async () => {},
      aoSairEspaco: () => {},
      aoApagarConta: () => {},
      aoVoltar: () => {},
      erroDe: () => 'erro',
    };
    let mudar: (v: boolean) => void = () => {};
    function Caixa() {
      const [v, setV] = useState(true);
      mudar = setV;
      return <Definicoes {...props} lembreteAtivo={v} />;
    }
    await montar(<Caixa />);
    expect(screen.getByRole('switch', { name: 'Lembrete diário' })).toBeChecked();
    await act(async () => mudar(false));
    expect(screen.getByRole('switch', { name: 'Lembrete diário' })).not.toBeChecked();
  });

  it('mudar a hora: valida HH:MM e grava', async () => {
    await montar(<DefinicoesRota />);
    await fireEvent.press(screen.getByRole('button', { name: 'Hora: 21:00' }));
    await fireEvent.changeText(screen.getByLabelText('Hora'), '2590');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar a hora' }));
    expect(screen.getByText('Escreve a hora assim: 21:00.')).toBeTruthy();
    expect(api.atualizarLembrete).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Hora'), '0730');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar a hora' }));
    await waitFor(() => expect(api.atualizarLembrete).toHaveBeenCalledWith(true, '07:30'));
  });

  it('editar o nome e o tratamento usa guardarPerfil com o fuso do perfil', async () => {
    await montar(<DefinicoesRota />);
    await fireEvent.press(screen.getByRole('button', { name: 'Nome: Roberto' }));
    await fireEvent.changeText(screen.getByLabelText('Como te chamas?'), ' Beto ');
    await fireEvent.press(screen.getByRole('radio', { name: 'Neutro' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.guardarPerfil).toHaveBeenCalledWith('Beto', 'neutro', 'Europe/Lisbon'));
  });

  it('"Sair do espaço" e "Apagar a minha conta" levam aos passos seguintes; "Terminar sessão" termina', async () => {
    await montar(<DefinicoesRota />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sair do espaço' }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/nos/sair', params: { modo: 'sair' } });
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar a minha conta' }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/nos/sair', params: { modo: 'apagar' } });
    await fireEvent.press(screen.getByRole('button', { name: 'Terminar sessão' }));
    await waitFor(() => expect(api.terminarSessao).toHaveBeenCalled());
  });
});

describe('Sobre', () => {
  it('crédito, versão e a privacidade "Em breve" enquanto não há ligação', async () => {
    await montar(<SobreRota />);
    expect(screen.getByText('Feita pela Marina e pelo Roberto')).toBeTruthy();
    expect(screen.getByText('Versão')).toBeTruthy();
    expect(screen.getByText('Em breve')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Política de privacidade' })).toBeNull();
  });
});

describe('Espaço anterior', () => {
  const ANTIGO: Espaco = { id: 'e0', codigo: 'ABC234', inicioRelacao: null, fechado: true, plano: 'gratis', nome: 'Lado a Lado', iconeEmoji: null, iconeCor: null, iconeFoto: null };
  it('só leitura: diário desse espaço sem "Escrever"; momentos sem abrir', async () => {
    api.espacosAnteriores.mockResolvedValue([ANTIGO]);
    api.diasDiario.mockResolvedValue([{ dia: '2025-03-02', meuTexto: 'O teu abraço.', parEscreveu: true, parTexto: 'O teu riso.', parApagado: false }]);
    api.diasJuntos.mockResolvedValue(1);
    api.momentos.mockResolvedValue([{ id: 'm1', autorId: 'u-roberto', titulo: 'Praia', dia: '2025-03-01', categoria: null, local: null, texto: null, fotos: [], extra: {} }]);
    api.urlsFotos.mockResolvedValue({});
    await montar(<AnteriorRota />);
    expect(await screen.findByText('O teu abraço.')).toBeTruthy();
    expect(screen.getByText('Lado a Lado')).toBeTruthy();
    expect(api.diasDiario).toHaveBeenCalledWith(expect.objectContaining({ espacoId: 'e0' }));
    expect(screen.queryByRole('button', { name: /Escrever/ })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Momentos' }));
    expect(await screen.findByText('Praia')).toBeTruthy();
    expect(api.momentos).toHaveBeenCalledWith('e0');
    expect(screen.queryByRole('button', { name: /Abrir/ })).toBeNull();
  });
  it('sem espaços anteriores diz isso', async () => {
    api.espacosAnteriores.mockResolvedValue([]);
    await montar(<AnteriorRota />);
    expect(await screen.findByText('Não tens espaços anteriores.')).toBeTruthy();
  });
});
