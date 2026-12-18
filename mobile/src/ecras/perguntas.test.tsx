// Rotas de app/(tabs)/nos/perguntas com a `api` falsa (o teste fica fora de app/ para não virar rota).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import PerguntaRota from '../../app/(tabs)/nos/perguntas/[id]';
import BaralhoRota from '../../app/(tabs)/nos/perguntas/baralho/[baralho]';
import PerguntasRota from '../../app/(tabs)/nos/perguntas/index';
import type { Baralho, Espaco, Perfil, Pergunta, RespostaPergunta } from '../api';
import { Pergunta as EcraPergunta } from './Pergunta';
import { hojeLocal } from '../lib/datas';
import { t } from '../textos';
import { montar } from '../ui/testUtil';

jest.mock('../api', () => {
  const real = jest.requireActual('../api');
  return {
    ...real,
    api: { perguntas: jest.fn(), respostasPerguntas: jest.fn(), responderPergunta: jest.fn(), criarPergunta: jest.fn(), apagarPergunta: jest.fn() },
  };
});
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
const mockParams: { id?: string; baralho?: string } = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => {},
}));
jest.mock('../estado/sessao', () => ({ useSessao: () => ({ userId: 'u-roberto', carregando: false }) }));
jest.mock('../lib/avisos', () => ({ aoAtualizarDiario: () => () => {} }));

const perfil = (userId: string, nome: string): Perfil => ({ userId, nome, tratamento: 'ele', fuso: 'Europe/Lisbon', lembreteAtivo: true, lembreteHora: '21:00' });
const ESPACO: Espaco = { id: 'e1', codigo: 'K7MQ2P', inicioRelacao: null, fechado: false, plano: 'gratis', nome: null, iconeEmoji: null, iconeCor: null, iconeFoto: null };
const mockEspaco = { espaco: ESPACO as Espaco, eu: perfil('u-roberto', 'Roberto'), par: perfil('u-marina', 'Marina') as Perfil | null, recarregar: jest.fn(async () => {}), erro: null };
jest.mock('../estado/espaco', () => ({ useEspaco: () => mockEspaco }));

const { api } = jest.requireMock('../api') as { api: Record<string, jest.Mock> };

/** AAAA-MM-DD daqui a `n` dias (na data local). */
function daquiA(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const p = (id: string, baralho: Baralho, texto: string, x: Partial<Pergunta> = {}): Pergunta => ({
  id,
  baralho,
  texto,
  posicao: 0,
  publicarEm: null,
  autorId: null,
  criadaEm: '2026-12-01T09:00:00.000Z',
  ...x,
});
const r = (de: Pergunta, x: Partial<RespostaPergunta> = {}): RespostaPergunta => ({
  perguntaId: de.id,
  baralho: de.baralho,
  pergunta: de.texto,
  ativa: true,
  minha: null,
  minhaEm: null,
  parRespondeu: false,
  parResposta: null,
  parEm: null,
  ...x,
});

const D1 = p('d1', 'divertidas', 'Qual é a tua mania mais engraçada?', { posicao: 1 });
const D2 = p('d2', 'divertidas', 'Que música cantas sempre mal?', { posicao: 2 });
const V1 = p('v1', 'viagens', 'Que viagem ainda nos falta fazer?');
const HOJE = p('h0', 'hoje', 'O que te fez sorrir hoje?', { publicarEm: hojeLocal() });
const ONTEM = p('h-1', 'hoje', 'Que cheiro te leva à infância?', { publicarEm: daquiA(-1) });
const AMANHA = p('h1', 'hoje', 'A pergunta de amanhã', { publicarEm: daquiA(1) });
const N1 = p('n1', 'nossas', 'Onde jantamos sexta?', { autorId: 'u-roberto' });
const N2 = p('n2', 'nossas', 'Qual foi o nosso melhor domingo?', { autorId: 'u-roberto' });
const N3 = p('n3', 'nossas', 'Que filme vemos a seguir?', { autorId: 'u-marina' });
// Como vem do servidor: por nome do baralho em inglês (custom, daily, fun, travel).
const CATALOGO = [N1, N2, N3, AMANHA, HOJE, ONTEM, D1, D2, V1];

beforeEach(() => {
  jest.clearAllMocks();
  delete mockParams.id;
  delete mockParams.baralho;
  mockEspaco.espaco = ESPACO;
  mockEspaco.par = perfil('u-marina', 'Marina');
  api.perguntas.mockResolvedValue(CATALOGO);
  api.respostasPerguntas.mockResolvedValue([]);
  api.responderPergunta.mockResolvedValue(undefined);
  api.apagarPergunta.mockResolvedValue(undefined);
});

describe('Perguntas (lista de baralhos)', () => {
  it('lista_mostra_ponto_quando_par_espera', async () => {
    api.respostasPerguntas.mockResolvedValue([r(D1, { parRespondeu: true }), r(V1, { minha: 'Os Açores', parRespondeu: true, parResposta: 'O Japão' })]);
    await montar(<PerguntasRota />);
    expect(await screen.findByText('0 de 2 respondidas pelos dois')).toBeTruthy();
    expect(screen.getByTestId('ponto-divertidas')).toBeTruthy();
    expect(screen.queryByTestId('ponto-viagens')).toBeNull();
    expect(screen.getByText('1 de 1 respondidas pelos dois')).toBeTruthy();
    // O leitor de ecrã também diz o que o ponto quer dizer.
    expect(screen.getByRole('button', { name: /^Divertidas: 0 de 2 respondidas pelos dois\. Marina respondeu/ })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('baralho-divertidas'));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/perguntas/baralho/divertidas');
  });

  it('espaço fechado: sem ponto nem convite para responder, na lista e na pergunta de hoje', async () => {
    mockEspaco.espaco = { ...ESPACO, fechado: true };
    api.respostasPerguntas.mockResolvedValue([r(D1, { parRespondeu: true }), r(HOJE, { parRespondeu: true })]);
    await montar(<PerguntasRota />);
    expect(await screen.findByText('0 de 2 respondidas pelos dois')).toBeTruthy();
    expect(screen.queryByTestId('ponto-divertidas')).toBeNull();
    expect(screen.getByRole('button', { name: 'Divertidas: 0 de 2 respondidas pelos dois.' })).toBeTruthy();
    expect(screen.getByText('Marina respondeu · ficou por revelar')).toBeTruthy();
    expect(screen.queryByTestId('ic-cadeado-estado')).toBeNull();
    expect(screen.queryByText(/responde para ver/i)).toBeNull();
    expect(screen.queryByLabelText(/responde para ver/i)).toBeNull();
  });

  it('os baralhos ficam pela ordem da app e não pela do servidor; os vazios não aparecem', async () => {
    api.respostasPerguntas.mockResolvedValue([r(V1, { minha: 'Os Açores' })]);
    await montar(<PerguntasRota />);
    await screen.findByText('Divertidas');
    expect(screen.getAllByTestId(/^baralho-/).map((x) => x.props.testID)).toEqual([
      'baralho-divertidas',
      'baralho-viagens',
      'baralho-nossas',
      'baralho-hoje',
      'baralho-respondidas',
    ]);
    expect(screen.getByText('Perguntas de outros dias')).toBeTruthy();
    expect(screen.getByText('1 com a tua resposta')).toBeTruthy();
  });

  it('a pergunta de hoje segue a data do telemóvel: a de amanhã ainda não aparece', async () => {
    api.respostasPerguntas.mockResolvedValue([r(HOJE, { parRespondeu: true })]);
    await montar(<PerguntasRota />);
    expect(await screen.findByText('O que te fez sorrir hoje?')).toBeTruthy();
    expect(screen.getByText('Pergunta de hoje')).toBeTruthy();
    expect(screen.getByText('Marina respondeu · responde para ver')).toBeTruthy();
    expect(screen.queryByText('A pergunta de amanhã')).toBeNull();
    await fireEvent.press(screen.getByTestId('pergunta-hoje'));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/perguntas/h0');
  });

  it('erro ao carregar: diz o que fazer e deixa tentar outra vez', async () => {
    api.perguntas.mockRejectedValueOnce(new TypeError('Network request failed'));
    await montar(<PerguntasRota />);
    expect(await screen.findByText(t('erro_rede'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar outra vez' }));
    expect(await screen.findByText('Divertidas')).toBeTruthy();
  });
});

describe('Baralho', () => {
  it('cada pergunta mostra o seu estado; as reveladas, o início das duas respostas', async () => {
    mockParams.baralho = 'divertidas';
    const longa = 'Arrumar as canetas por cores antes de começar a trabalhar, todos os dias, sem falhar um, mesmo com pressa.';
    api.respostasPerguntas.mockResolvedValue([r(D1, { minha: longa, parRespondeu: true, parResposta: 'Falar com as plantas.' })]);
    await montar(<BaralhoRota />);
    expect(await screen.findByRole('header', { name: 'Divertidas' })).toBeTruthy();
    expect(screen.getByText('Reveladas')).toBeTruthy();
    expect(screen.getByText('Falar com as plantas.')).toBeTruthy();
    expect(screen.queryByText(longa)).toBeNull();
    expect(screen.getByText(/^Arrumar as canetas .*…$/)).toBeTruthy();
    expect(screen.getByText('Por responder')).toBeTruthy();
    // Pela posição no baralho.
    expect(screen.getAllByTestId(/^pergunta-/).map((x) => x.props.testID)).toEqual(['pergunta-d1', 'pergunta-d2']);
    await fireEvent.press(screen.getByTestId('pergunta-d2'));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/perguntas/d2');
  });

  it('"à espera" e "respondeu" dizem o nome do par, sem mostrar a resposta dele', async () => {
    mockParams.baralho = 'divertidas';
    api.respostasPerguntas.mockResolvedValue([r(D1, { minha: 'As canetas.' }), r(D2, { parRespondeu: true })]);
    await montar(<BaralhoRota />);
    expect(await screen.findByText('Respondeste · à espera de Marina')).toBeTruthy();
    expect(screen.getByText('Marina respondeu · responde para ver')).toBeTruthy();
  });

  it('espaço fechado: "respondeu" fica neutro, sem convite para responder', async () => {
    mockEspaco.espaco = { ...ESPACO, fechado: true };
    mockParams.baralho = 'divertidas';
    api.respostasPerguntas.mockResolvedValue([r(D2, { parRespondeu: true })]);
    await montar(<BaralhoRota />);
    expect(await screen.findByText('Marina respondeu · ficou por revelar')).toBeTruthy();
    expect(screen.queryByTestId('ic-cadeado-estado')).toBeNull();
    expect(screen.queryByText(/responde para ver/i)).toBeNull();
    expect(screen.queryByLabelText(/responde para ver/i)).toBeNull();
  });

  it('sem a minha resposta, a do par nunca aparece, mesmo que venha nos dados', async () => {
    mockParams.baralho = 'divertidas';
    api.respostasPerguntas.mockResolvedValue([r(D1, { parRespondeu: true, parResposta: 'segredo' })]);
    await montar(<BaralhoRota />);
    expect(await screen.findByText('Marina respondeu · responde para ver')).toBeTruthy();
    expect(screen.queryByText('segredo')).toBeNull();
  });

  it('"Perguntas de outros dias" só tem as de dias passados', async () => {
    mockParams.baralho = 'hoje';
    await montar(<BaralhoRota />);
    expect(await screen.findByRole('header', { name: 'Perguntas de outros dias' })).toBeTruthy();
    expect(screen.getAllByTestId(/^pergunta-/).map((x) => x.props.testID)).toEqual(['pergunta-h-1']);
  });

  it('nossas_criar_e_apagar', async () => {
    mockParams.baralho = 'nossas';
    api.respostasPerguntas.mockResolvedValue([r(N2, { minha: 'O da praia.' })]);
    api.criarPergunta.mockImplementation(async (texto: string) => p('n9', 'nossas', texto, { autorId: 'u-roberto' }));
    await montar(<BaralhoRota />);
    expect(await screen.findByText('Onde jantamos sexta?')).toBeTruthy();
    // Só a minha sem respostas tem "Apagar": nem a minha já respondida, nem a da Marina.
    expect(screen.getAllByRole('button', { name: /^Apagar/ })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Apagar: Onde jantamos sexta?' })).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Criar uma pergunta' }));
    await fireEvent.changeText(await screen.findByLabelText('A pergunta'), '  Praia ou serra?  ');
    expect(screen.getByText('19/200')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.criarPergunta).toHaveBeenCalledWith('Praia ou serra?'));
    expect(await screen.findByText('Praia ou serra?')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Apagar: Onde jantamos sexta?' }));
    expect(await screen.findByText('Apagar esta pergunta?')).toBeTruthy();
    expect(api.apagarPergunta).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('confirmar-apagar'));
    await waitFor(() => expect(api.apagarPergunta).toHaveBeenCalledWith('n1'));
    await waitFor(() => expect(screen.queryByText('Onde jantamos sexta?')).toBeNull());
  });

  it('pergunta nossa com mais de 200 caracteres não se guarda', async () => {
    mockParams.baralho = 'nossas';
    await montar(<BaralhoRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Criar uma pergunta' }));
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    expect((await screen.findByLabelText('A pergunta')).props.maxLength).toBe(200);
  });

  it('se apagar falhar porque já há respostas, a folha diz porquê', async () => {
    mockParams.baralho = 'nossas';
    const { ErroApp } = jest.requireActual('../api');
    api.apagarPergunta.mockRejectedValue(new ErroApp('pergunta_com_respostas'));
    await montar(<BaralhoRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar: Onde jantamos sexta?' }));
    await fireEvent.press(await screen.findByTestId('confirmar-apagar'));
    expect(await screen.findByText(t('erro_pergunta_com_respostas'))).toBeTruthy();
  });

  it('respondidas_inclui_inativas', async () => {
    mockParams.baralho = 'respondidas';
    const antiga = p('antiga', 'profundas', 'Uma pergunta que já saiu do baralho');
    api.respostasPerguntas.mockResolvedValue([
      r(antiga, { ativa: false, minha: 'A minha de então.' }),
      r(D1, { minha: 'As canetas.' }),
      r(D2, { parRespondeu: true }),
    ]);
    await montar(<BaralhoRota />);
    expect(await screen.findByRole('header', { name: 'Respondidas' })).toBeTruthy();
    // Todas as que têm a minha resposta (a retirada também); a que só o par respondeu, não.
    expect(screen.getAllByTestId(/^pergunta-/).map((x) => x.props.testID)).toEqual(['pergunta-antiga', 'pergunta-d1']);
    expect(screen.getByText('Uma pergunta que já saiu do baralho')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Criar uma pergunta' })).toBeNull();
    await fireEvent.press(screen.getByTestId('pergunta-antiga'));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/perguntas/antiga');
  });
});

describe('Pergunta', () => {
  it('pergunta_as_cegas_nao_mostra_texto', async () => {
    const guardarEmDisco = jest.spyOn(AsyncStorage, 'setItem');
    mockParams.id = 'd1';
    api.respostasPerguntas
      .mockResolvedValueOnce([r(D1, { parRespondeu: true })])
      .mockResolvedValue([r(D1, { minha: 'a minha', parRespondeu: true, parResposta: 'segredo' })]);
    await montar(<PerguntaRota />);
    expect(await screen.findByRole('header', { name: 'Qual é a tua mania mais engraçada?' })).toBeTruthy();
    expect(screen.queryByText('segredo')).toBeNull();
    expect(screen.getByTestId('bloco-desfocado', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('Já respondeu. Responde para ver.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('A tua resposta'), '  a minha  ');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.responderPergunta).toHaveBeenCalledWith('d1', 'a minha'));
    // Depois de recarregar, aparecem as duas.
    expect(await screen.findByText('segredo')).toBeTruthy();
    expect(screen.getByText('a minha')).toBeTruthy();
    expect(screen.queryByTestId('bloco-desfocado', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByLabelText('A tua resposta')).toBeNull();
    // As respostas reveladas ficam só em memória.
    expect(guardarEmDisco).not.toHaveBeenCalled();
  });

  it('erro_ao_guardar_mantem_texto', async () => {
    mockParams.id = 'd1';
    api.responderPergunta.mockRejectedValue(new TypeError('Network request failed'));
    await montar(<PerguntaRota />);
    await fireEvent.changeText(await screen.findByLabelText('A tua resposta'), 'o teu riso');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText(t('erro_rede'))).toBeTruthy();
    expect(screen.getByLabelText('A tua resposta').props.value).toBe('o teu riso');
  });

  it('sem texto não se guarda; o campo aceita até 1000 e mostra o contador', async () => {
    mockParams.id = 'd1';
    await montar(<PerguntaRota />);
    const campo = await screen.findByLabelText('A tua resposta');
    expect(campo.props.maxLength).toBe(1000);
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    await fireEvent.changeText(campo, '   ');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    await fireEvent.changeText(campo, 'olá');
    expect(screen.getByText('3/1000')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled();
  });

  it('"Editar" na minha resposta: corrige e guarda; "Cancelar" deixa como estava', async () => {
    mockParams.id = 'd1';
    api.respostasPerguntas.mockResolvedValue([r(D1, { minha: 'As canetas.', parRespondeu: true, parResposta: 'As plantas.' })]);
    await montar(<PerguntaRota />);
    expect(await screen.findByText('As canetas.')).toBeTruthy();
    expect(screen.getByText('As plantas.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Editar a tua resposta' }));
    expect(screen.getByLabelText('A tua resposta').props.value).toBe('As canetas.');
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByLabelText('A tua resposta')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Editar a tua resposta' }));
    await fireEvent.changeText(screen.getByLabelText('A tua resposta'), 'As canetas, por cores.');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.responderPergunta).toHaveBeenCalledWith('d1', 'As canetas, por cores.'));
  });

  it('pergunta retirada com a minha resposta (Respondidas ou aviso): lê-se, mas não se edita', async () => {
    mockParams.id = 'antiga';
    const antiga = p('antiga', 'profundas', 'Uma pergunta que já saiu do baralho');
    api.respostasPerguntas.mockResolvedValue([r(antiga, { ativa: false, minha: 'A minha de então.', parRespondeu: true, parResposta: 'A dela.' })]);
    await montar(<PerguntaRota />);
    expect(await screen.findByRole('header', { name: 'Uma pergunta que já saiu do baralho' })).toBeTruthy();
    expect(screen.getByText('A minha de então.')).toBeTruthy();
    expect(screen.getByText('A dela.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Editar a tua resposta' })).toBeNull();
    expect(screen.queryByLabelText('A tua resposta')).toBeNull();
  });

  it('pergunta de amanhã (ou que não existe): não abre', async () => {
    mockParams.id = 'h1';
    await montar(<PerguntaRota />);
    expect(await screen.findByText(t('erro_pergunta_inexistente'))).toBeTruthy();
    expect(screen.queryByText('A pergunta de amanhã')).toBeNull();
    expect(screen.queryByLabelText('A tua resposta')).toBeNull();
  });

  it('pergunta de amanhã a que o par (noutro fuso) já respondeu: continua sem abrir', async () => {
    mockParams.id = 'h1';
    api.respostasPerguntas.mockResolvedValue([r(AMANHA, { parRespondeu: true })]);
    await montar(<PerguntaRota />);
    expect(await screen.findByText(t('erro_pergunta_inexistente'))).toBeTruthy();
    expect(screen.queryByText('A pergunta de amanhã')).toBeNull();
    expect(screen.queryByLabelText('A tua resposta')).toBeNull();
    expect(screen.queryByText('Já respondeu. Responde para ver.')).toBeNull();
  });

  it('sem a minha resposta, a do par nunca aparece, mesmo que chegue ao ecrã', async () => {
    const nada = () => {};
    await montar(
      <EcraPergunta
        pergunta={{ texto: 'Qual é a tua mania mais engraçada?', origem: 'Divertidas' }}
        minha={null}
        parRespondeu
        parResposta="segredo"
        eu={{ nome: 'Roberto' }}
        par={{ nome: 'Marina' }}
        podeResponder
        retirada={false}
        aCarregar={false}
        erro={null}
        aoRecarregar={nada}
        aoGuardar={async () => {}}
        erroDe={String}
        aoVoltar={nada}
      />,
    );
    expect(screen.queryByText('segredo')).toBeNull();
    expect(screen.getByTestId('bloco-desfocado', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('Já respondeu. Responde para ver.')).toBeTruthy();
  });

  it('espaco_fechado_so_leitura', async () => {
    mockEspaco.espaco = { ...ESPACO, fechado: true };
    mockParams.id = 'd1';
    api.respostasPerguntas.mockResolvedValue([r(D1, { minha: 'As canetas.' }), r(D2, { parRespondeu: true })]);
    const a = await montar(<PerguntaRota />);
    expect(await screen.findByText('As canetas.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Editar a tua resposta' })).toBeNull();
    expect(screen.queryByLabelText('A tua resposta')).toBeNull();
    await a.unmount();

    // Sem resposta minha: não há campo nem convite para responder.
    mockParams.id = 'd2';
    const b = await montar(<PerguntaRota />);
    await screen.findByRole('header', { name: 'Que música cantas sempre mal?' });
    expect(screen.queryByLabelText('A tua resposta')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull();
    expect(screen.queryByText('Já respondeu. Responde para ver.')).toBeNull();
    await b.unmount();

    delete mockParams.id;
    mockParams.baralho = 'nossas';
    await montar(<BaralhoRota />);
    await screen.findByText('Onde jantamos sexta?');
    expect(screen.queryByRole('button', { name: 'Criar uma pergunta' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Apagar/ })).toBeNull();
  });
});
