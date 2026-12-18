// Rotas de app/(tabs)/nos com a `api` falsa (o teste fica fora de app/ para não virar rota).
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import NomeRota from '../../app/(tabs)/nos/nome';
import NosRota from '../../app/(tabs)/nos/index';
import { Nos } from './Nos';
import type { Contagem, Espaco, Perfil, Pergunta } from '../api';
import { hojeLocal } from '../lib/datas';
import { nomeDoEspaco } from '../lib/espaco';
import { montar } from '../ui/testUtil';

jest.mock('../api', () => {
  const real = jest.requireActual('../api');
  return {
    ...real,
    api: {
      espacosAnteriores: jest.fn(),
      definirInicioRelacao: jest.fn(),
      atualizarEspaco: jest.fn(),
      enviarIconeEspaco: jest.fn(),
      apagarFotos: jest.fn(),
      urlsFotos: jest.fn(),
      resumoNos: jest.fn(),
      perguntas: jest.fn(),
      contagens: jest.fn(),
    },
  };
});
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({}),
  // Nos testes, ganhar foco é montar; `mockFoco.atual()` volta a dar foco ao ecrã montado.
  useFocusEffect: (f: () => void) => {
    mockFoco.atual = f;
    jest.requireActual('react').useEffect(f, [f]);
  },
}));
const mockFoco: { atual: (() => void) | null } = { atual: null };

const perfil = (userId: string, nome: string): Perfil => ({ userId, nome, tratamento: 'ele', fuso: 'Europe/Lisbon', lembreteAtivo: true, lembreteHora: '21:00' });
const ESPACO: Espaco = { id: 'e1', codigo: 'K7MQ2P', inicioRelacao: null, fechado: false, plano: 'gratis', nome: null, iconeEmoji: null, iconeCor: null, iconeFoto: null };
const mockEspaco = { espaco: ESPACO as Espaco, eu: perfil('u-roberto', 'Roberto'), par: perfil('u-marina', 'Marina') as Perfil | null, recarregar: jest.fn(async () => {}), erro: null };
jest.mock('../estado/espaco', () => ({ useEspaco: () => mockEspaco }));

const { api } = jest.requireMock('../api') as { api: Record<string, jest.Mock> };

const SEM_NUMEROS = { perguntasPorResponder: 0, objetivosCumpridos: 0, objetivosTotal: 0, capsulasParaAbrir: 0 };
const pergunta = (id: string, texto: string, publicarEm: string | null): Pergunta => ({
  id,
  baralho: 'hoje',
  texto,
  posicao: 0,
  publicarEm,
  autorId: null,
  criadaEm: '2026-12-01T09:00:00.000Z',
});

/** AAAA-MM-DD de há `n` dias (na data local). */
function haDias(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockEspaco.espaco = ESPACO;
  mockEspaco.par = perfil('u-marina', 'Marina');
  api.espacosAnteriores.mockResolvedValue([]);
  api.definirInicioRelacao.mockResolvedValue(undefined);
  api.atualizarEspaco.mockImplementation(async (campos: Partial<Espaco>) => ({ ...ESPACO, ...campos }));
  api.urlsFotos.mockResolvedValue({});
  api.resumoNos.mockResolvedValue(SEM_NUMEROS);
  api.perguntas.mockResolvedValue([]);
  api.contagens.mockResolvedValue([]);
});

describe('nomeDoEspaco', () => {
  it('sem nome usa o nome da app', () => {
    expect(nomeDoEspaco({ nome: null })).toBe('Between Us and Beyond');
    expect(nomeDoEspaco({ nome: 'Nosso Caminho' })).toBe('Nosso Caminho');
  });
});

describe('Nós', () => {
  it('com o início há 390 dias mostra "Há 390 dias juntos"', async () => {
    mockEspaco.espaco = { ...ESPACO, inicioRelacao: haDias(390) };
    await montar(<NosRota />);
    expect(screen.getByLabelText('Há 390 dias juntos')).toBeTruthy();
    expect(screen.getByText('390')).toBeTruthy();
    expect(screen.queryByText('Quando começou a vossa história?')).toBeNull();
  });

  it('no próprio dia diz "Começou hoje" (e não "0 dias juntos")', async () => {
    mockEspaco.espaco = { ...ESPACO, inicioRelacao: haDias(0) };
    await montar(<NosRota />);
    expect(screen.getByLabelText('Começou hoje')).toBeTruthy();
    expect(screen.getByText('Começou hoje')).toBeTruthy();
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.queryByText('dias juntos')).toBeNull();
  });

  it('sem início pergunta quando começou e grava a data escrita', async () => {
    await montar(<NosRota />);
    await fireEvent.press(screen.getByRole('button', { name: 'Quando começou a vossa história?' }));
    await fireEvent.changeText(screen.getByLabelText('Data'), '13112025');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar a data' }));
    await waitFor(() => expect(api.definirInicioRelacao).toHaveBeenCalledWith('2025-11-13'));
    expect(mockEspaco.recarregar).toHaveBeenCalled();
  });

  it('sem par mostra o código de convite; com par não', async () => {
    mockEspaco.par = null;
    const r = await montar(<NosRota />);
    expect(screen.getByLabelText('Código: K 7 M Q 2 P')).toBeTruthy();
    await r.unmount();
    mockEspaco.par = perfil('u-marina', 'Marina');
    await montar(<NosRota />);
    expect(screen.queryByLabelText('Código: K 7 M Q 2 P')).toBeNull();
    expect(screen.getByText('Roberto & Marina')).toBeTruthy();
  });

  it('"Espaço anterior" só aparece se houver espaços anteriores', async () => {
    const r = await montar(<NosRota />);
    await waitFor(() => expect(api.espacosAnteriores).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Espaço anterior' })).toBeNull();
    await r.unmount();
    api.espacosAnteriores.mockResolvedValue([{ ...ESPACO, id: 'e0', fechado: true }]);
    await montar(<NosRota />);
    expect(await screen.findByRole('button', { name: 'Espaço anterior' })).toBeTruthy();
  });
});

describe('Nós → Para os dois', () => {
  it('para_os_dois_perguntas', async () => {
    api.resumoNos.mockResolvedValue({ ...SEM_NUMEROS, perguntasPorResponder: 2 });
    await montar(<NosRota />);
    expect(screen.getByRole('header', { name: 'Para os dois' })).toBeTruthy();
    expect(await screen.findByText('2 por responder')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Perguntas: 2 por responder' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/perguntas');
  });

  it('sem perguntas por responder, a linha Perguntas não leva número', async () => {
    await montar(<NosRota />);
    await waitFor(() => expect(api.resumoNos).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Perguntas' })).toBeTruthy();
    expect(screen.queryByText(/por responder/)).toBeNull();
  });

  it('pergunta_de_hoje_em_nos', async () => {
    api.perguntas.mockResolvedValue([pergunta('h1', 'A pergunta de amanhã', haDias(-1)), pergunta('h0', 'O que te fez sorrir hoje?', hojeLocal())]);
    await montar(<NosRota />);
    expect(await screen.findByText('O que te fez sorrir hoje?')).toBeTruthy();
    // Vale a data do telemóvel: a de amanhã, que o servidor já manda, não aparece.
    expect(screen.queryByText('A pergunta de amanhã')).toBeNull();
    await fireEvent.press(screen.getByTestId('nos-pergunta-hoje'));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/perguntas/h0');
  });

  it('sem pergunta para hoje, não há cartão', async () => {
    api.perguntas.mockResolvedValue([pergunta('h-1', 'A de ontem', haDias(1)), pergunta('h1', 'A pergunta de amanhã', haDias(-1))]);
    await montar(<NosRota />);
    await waitFor(() => expect(api.perguntas).toHaveBeenCalled());
    expect(screen.queryByTestId('nos-pergunta-hoje')).toBeNull();
  });

  it('a ordem é: dias juntos, pergunta de hoje, Para os dois', async () => {
    mockEspaco.espaco = { ...ESPACO, inicioRelacao: haDias(390) };
    api.perguntas.mockResolvedValue([pergunta('h0', 'O que te fez sorrir hoje?', hojeLocal())]);
    await montar(<NosRota />);
    await screen.findByTestId('nos-pergunta-hoje');
    const ordem = screen.getAllByTestId(/^(nos-dias|nos-pergunta-hoje|nos-para-os-dois|linha-nome)$/).map((x) => x.props.testID);
    expect(ordem).toEqual(['nos-dias', 'nos-pergunta-hoje', 'nos-para-os-dois', 'linha-nome']);
  });

  it('resumo_falha_nao_bloqueia', async () => {
    api.resumoNos.mockRejectedValue(new TypeError('Network request failed'));
    api.perguntas.mockRejectedValue(new TypeError('Network request failed'));
    await montar(<NosRota />);
    await waitFor(() => expect(api.resumoNos).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Perguntas' })).toBeTruthy();
    expect(screen.queryByText(/por responder/)).toBeNull();
    expect(screen.queryByTestId('nos-pergunta-hoje')).toBeNull();
    // O resto de Nós continua lá, sem erro.
    expect(screen.getByRole('button', { name: 'Definições' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Perguntas' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/perguntas');
  });

  it('ao voltar a Nós os números são pedidos outra vez; se falharem, ficam os que havia', async () => {
    api.resumoNos.mockResolvedValueOnce({ ...SEM_NUMEROS, perguntasPorResponder: 1 }).mockRejectedValue(new TypeError('Network request failed'));
    await montar(<NosRota />);
    expect(await screen.findByText('1 por responder')).toBeTruthy();
    await act(async () => mockFoco.atual?.());
    expect(api.resumoNos).toHaveBeenCalledTimes(2);
    expect(screen.getByText('1 por responder')).toBeTruthy();
  });
});

describe('Nós → objetivos e contagens', () => {
  const contagem = (x: Partial<Contagem>): Contagem => ({ id: 'c1', autorId: 'u-roberto', titulo: 'Roma', dia: haDias(-23), emoji: '✈️', anual: false, ...x });
  /** O dia de daqui a `n` dias, `anos` anos antes (nunca a 29 de fevereiro). */
  const anosAntesDe = (n: number, anos: number) => {
    const faltam = haDias(-n).endsWith('-02-29') ? n + 1 : n;
    const dia = haDias(-faltam);
    return { dia: `${Number(dia.slice(0, 4)) - anos}${dia.slice(4)}`, faltam };
  };

  it('nos_proxima_contagem', async () => {
    api.contagens.mockResolvedValue([contagem({ id: 'c0', titulo: 'Concerto', dia: haDias(10), emoji: null }), contagem({}), contagem({ id: 'c2', titulo: 'Lisboa', dia: haDias(-60), emoji: null })]);
    await montar(<NosRota />);
    // O emoji vai numa caixa ao lado do texto; o leitor de ecrã diz tudo junto.
    expect(await screen.findByRole('button', { name: 'Faltam 23 dias · Roma ✈️' })).toBeTruthy();
    expect(screen.getByText('Faltam 23 dias · Roma')).toBeTruthy();
    expect(within(screen.getByTestId('av-emoji-contagem')).getByText('✈️')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('nos-contagem'));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/contagens');
    // Com o cartão, não é preciso a linha.
    expect(screen.queryByRole('button', { name: 'Contagens' })).toBeNull();
  });

  it('no próprio dia: "É hoje!" sem emoji escrito no texto', async () => {
    api.contagens.mockResolvedValue([contagem({ dia: haDias(0) })]);
    await montar(<NosRota />);
    expect(await screen.findByText('É hoje! · Roma')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'É hoje! · Roma ✈️' })).toBeTruthy();
  });

  it('sem destino (aoContagens), o cartão da contagem não é um botão', async () => {
    const nada = () => {};
    await montar(
      <Nos
        nome="Nosso Caminho"
        icone={null}
        eu={{ nome: 'Roberto' }}
        par={{ nome: 'Marina' }}
        codigo={null}
        inicioRelacao={null}
        hoje={hojeLocal()}
        lembrete="21:00"
        tema="Linho"
        temAnterior={false}
        aoNomeIcone={nada}
        aoEnviarCodigo={nada}
        aoDefinicoes={nada}
        aoTema={nada}
        aoAnterior={nada}
        aoSobre={nada}
        aoGuardarInicio={async () => {}}
        erroDe={() => ''}
        proximaContagem={{ titulo: 'Roma', emoji: null, dias: 23 }}
      />,
    );
    expect(screen.getByText('Faltam 23 dias · Roma')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Faltam 23 dias · Roma' })).toBeNull();
  });

  it('o aniversário automático entra na escolha da próxima contagem', async () => {
    const inicio = anosAntesDe(12, 2);
    mockEspaco.espaco = { ...ESPACO, inicioRelacao: inicio.dia };
    api.contagens.mockResolvedValue([contagem({})]);
    await montar(<NosRota />);
    expect(await screen.findByText(`Faltam ${inicio.faltam} dias · 2 anos juntos`)).toBeTruthy();
    expect(screen.queryByText('Faltam 23 dias · Roma')).toBeNull();
    // Mesmo que as contagens não cheguem, o aniversário aparece.
    api.contagens.mockRejectedValue(new TypeError('Network request failed'));
    await act(async () => mockFoco.atual?.());
    expect(screen.getByText(`Faltam ${inicio.faltam} dias · 2 anos juntos`)).toBeTruthy();
  });

  it('sem contagens por chegar: sem cartão, e a linha Contagens leva lá', async () => {
    api.contagens.mockResolvedValue([contagem({ dia: haDias(3) })]);
    await montar(<NosRota />);
    await waitFor(() => expect(api.contagens).toHaveBeenCalled());
    expect(screen.queryByTestId('nos-contagem')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Contagens' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/contagens');
  });

  it('nos_linha_objetivos', async () => {
    api.resumoNos.mockResolvedValue({ ...SEM_NUMEROS, objetivosCumpridos: 3, objetivosTotal: 8 });
    await montar(<NosRota />);
    expect(await screen.findByText('3 de 8 cumpridos')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Objetivos: 3 de 8 cumpridos' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/objetivos');
  });

  it('nos_linha_capsulas', async () => {
    api.resumoNos.mockResolvedValue({ ...SEM_NUMEROS, capsulasParaAbrir: 1 });
    await montar(<NosRota />);
    expect(await screen.findByText('1 para abrir')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Cápsulas: 1 para abrir' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/capsulas');
  });

  it('sem cápsulas para abrir, a linha fica sem números (é por ela que se escreve a primeira)', async () => {
    await montar(<NosRota />);
    await waitFor(() => expect(api.resumoNos).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Cápsulas' })).toBeTruthy();
    expect(screen.queryByText(/para abrir/)).toBeNull();
  });

  it('"Para os dois": Perguntas, Objetivos e Cápsulas, por esta ordem', async () => {
    await montar(<NosRota />);
    await waitFor(() => expect(api.resumoNos).toHaveBeenCalled());
    const linhas = within(screen.getByTestId('nos-para-os-dois')).getAllByTestId(/^linha-(perguntas|objetivos|capsulas)$/).map((x) => x.props.testID);
    expect(linhas).toEqual(['linha-perguntas', 'linha-objetivos', 'linha-capsulas']);
  });

  it('sem objetivos, a linha fica sem números (é por ela que se cria o primeiro)', async () => {
    await montar(<NosRota />);
    await waitFor(() => expect(api.resumoNos).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Objetivos' })).toBeTruthy();
    expect(screen.queryByText(/cumpridos/)).toBeNull();
  });

  it('a ordem é: dias juntos, próxima contagem, pergunta de hoje, Para os dois', async () => {
    mockEspaco.espaco = { ...ESPACO, inicioRelacao: haDias(390) };
    api.perguntas.mockResolvedValue([pergunta('h0', 'O que te fez sorrir hoje?', hojeLocal())]);
    api.contagens.mockResolvedValue([contagem({})]);
    await montar(<NosRota />);
    await screen.findByTestId('nos-pergunta-hoje');
    await screen.findByTestId('nos-contagem');
    const ordem = screen.getAllByTestId(/^(nos-dias|nos-contagem|nos-pergunta-hoje|nos-para-os-dois|linha-nome)$/).map((x) => x.props.testID);
    expect(ordem).toEqual(['nos-dias', 'nos-contagem', 'nos-pergunta-hoje', 'nos-para-os-dois', 'linha-nome']);
  });
});

describe('Nós → nome e ícone', () => {
  it('escolher "Nosso Caminho" e "Guardar" chama atualizarEspaco com esse nome', async () => {
    await montar(<NomeRota />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Nosso Caminho' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.atualizarEspaco).toHaveBeenCalledWith(expect.objectContaining({ nome: 'Nosso Caminho' })));
    expect(mockEspaco.recarregar).toHaveBeenCalled();
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('"Outro…" com 31 caracteres desativa "Guardar"; com 30 volta a ativar', async () => {
    await montar(<NomeRota />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Outro…' }));
    await fireEvent.changeText(screen.getByLabelText('Outro nome'), 'a'.repeat(31));
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Outro nome'), 'a'.repeat(30));
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled();
  });

  it('"Usar o nome da app" grava nome = null', async () => {
    mockEspaco.espaco = { ...ESPACO, nome: 'Só Nosso' };
    await montar(<NomeRota />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Usar o nome da app' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.atualizarEspaco).toHaveBeenCalledWith(expect.objectContaining({ nome: null })));
  });

  it('escolher um emoji e uma cor grava os dois', async () => {
    await montar(<NomeRota />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Emoji 🍷' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Cor lilás' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() =>
      expect(api.atualizarEspaco).toHaveBeenCalledWith(expect.objectContaining({ iconeEmoji: '🍷', iconeCor: 'lilas', iconeFoto: null })),
    );
  });
});
