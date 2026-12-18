// Rotas de app/(tabs)/nos/capsulas com a `api` falsa (o teste fica fora de app/ para não virar rota).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, Animated } from 'react-native';
import CapsulaRota from '../../app/(tabs)/nos/capsulas/[id]';
import EscreverCapsulaRota from '../../app/(tabs)/nos/capsulas/escrever';
import CapsulasRota from '../../app/(tabs)/nos/capsulas/index';
import type { Capsula, Espaco, Perfil } from '../api';
import { ErroApp } from '../api';
import { paraCampoData } from '../lib/datas';
import { montar } from '../ui/testUtil';
import { DURACAO_ABRIR } from './Capsula';

jest.mock('../api', () => {
  const real = jest.requireActual('../api');
  return {
    ...real,
    api: {
      capsulas: jest.fn(),
      escreverCapsula: jest.fn(),
      editarCapsula: jest.fn(),
      apagarCapsula: jest.fn(),
      abrirCapsula: jest.fn(),
    },
  };
});
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn(), canGoBack: () => true };
const mockParams: { id?: string } = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => {},
}));
jest.mock('../estado/sessao', () => ({ useSessao: () => ({ userId: 'u-roberto', carregando: false }) }));

const perfil = (userId: string, nome: string): Perfil => ({ userId, nome, tratamento: 'ele', fuso: 'Europe/Lisbon', lembreteAtivo: true, lembreteHora: '21:00' });
const ESPACO: Espaco = { id: 'e1', codigo: 'K7MQ2P', inicioRelacao: null, fechado: false, plano: 'gratis', nome: null, iconeEmoji: null, iconeCor: null, iconeFoto: null };
const MARINA = perfil('u-marina', 'Marina');
const mockEspaco = { espaco: ESPACO as Espaco, eu: perfil('u-roberto', 'Roberto'), par: MARINA as Perfil | null, recarregar: jest.fn(async () => {}), erro: null };
jest.mock('../estado/espaco', () => ({ useEspaco: () => mockEspaco }));

const { api } = jest.requireMock('../api') as { api: Record<string, jest.Mock> };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** AAAA-MM-DD daqui a `n` dias (na data local); negativo = já passou. */
function daquiA(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return iso(d);
}

const EU = 'u-roberto';
const PAR = 'u-marina';
const capsula = (id: string, x: Partial<Capsula>): Capsula => ({
  id,
  autorId: PAR,
  destinatarioId: EU,
  titulo: `Cápsula ${id}`,
  texto: null,
  abreEm: '2027-02-14',
  abertaEm: null,
  criadaEm: '2026-12-01T09:00:00.000Z',
  pronta: false,
  editavel: false,
  ...x,
});
const SEGREDO = 'Escrevo isto na varanda, contigo a dormir lá dentro.';
// Para mim: pronta por abrir (a carta já vem do servidor!), fechada e aberta.
const K1 = capsula('k1', { titulo: 'Para um dia qualquer', abreEm: daquiA(-1), pronta: true, texto: SEGREDO });
const K2 = capsula('k2', { titulo: 'Para o Dia dos Namorados' });
const K3 = capsula('k3', { titulo: 'Do verão passado', abreEm: '2026-11-20', pronta: true, abertaEm: '2026-11-21T12:00:00.000Z', texto: 'Ainda cheira a mar.' });
// Minhas: uma que ainda dá para mudar, uma que o par já pode abrir (e ainda não abriu), uma aberta e uma sem destinatário.
const K4 = capsula('k4', { autorId: EU, destinatarioId: PAR, titulo: 'Para os teus anos', abreEm: daquiA(200), texto: 'Parabéns, meu amor.', editavel: true });
const K5 = capsula('k5', { autorId: EU, destinatarioId: PAR, titulo: 'Para a semana difícil', abreEm: daquiA(-2), texto: 'Vai correr bem.' });
const K6 = capsula('k6', { autorId: EU, destinatarioId: PAR, titulo: 'Do primeiro mês', abreEm: '2026-10-01', abertaEm: '2026-10-02T12:00:00.000Z', texto: 'Já passou um mês.' });
const K7 = capsula('k7', { autorId: EU, destinatarioId: null, titulo: 'Ficou comigo', abreEm: daquiA(90), texto: 'Uma carta sem destino.' });
const CAPSULAS = [K6, K3, K5, K1, K7, K4, K2];

beforeEach(() => {
  jest.clearAllMocks();
  delete mockParams.id;
  mockEspaco.espaco = ESPACO;
  mockEspaco.par = MARINA;
  api.capsulas.mockResolvedValue(CAPSULAS);
  api.escreverCapsula.mockResolvedValue('k-nova');
  api.editarCapsula.mockResolvedValue(undefined);
  api.apagarCapsula.mockResolvedValue(undefined);
  api.abrirCapsula.mockImplementation(async (id: string) => ({ ...CAPSULAS.find((c) => c.id === id)!, abertaEm: '2026-12-18T10:00:00.000Z' }));
  // (Sobre o mock do jest-expo: repor com mockRestore deixava-o sem resposta.)
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});

let timing: jest.SpyInstance | null = null;
afterEach(() => {
  timing?.mockRestore();
  timing = null;
});
/** As durações das animações pedidas com a metade da duração de abrir (a do envelope e a da carta). */
const animacoesDeAbrir = () => (timing?.mock.calls ?? []).filter(([, cfg]) => (cfg as { duration?: number }).duration === DURACAO_ABRIR / 2);

const ids = (padrao: RegExp) => screen.getAllByTestId(padrao).map((x) => x.props.testID as string);
const escrever = async (titulo: string, carta: string, data: string) => {
  await fireEvent.changeText(screen.getByLabelText('Título'), titulo);
  await fireEvent.changeText(screen.getByLabelText('Carta'), carta);
  await fireEvent.changeText(screen.getByLabelText('Abre a'), data);
};

describe('Cápsulas (lista)', () => {
  // (Sem medidas, a lista do teste só desenha as primeiras linhas: cada teste leva poucas cápsulas.)
  it('as quatro secções, pela ordem: Para abrir, Fechadas, Abertas, As que escrevi', async () => {
    api.capsulas.mockResolvedValue([K4, K3, K2, K1]);
    await montar(<CapsulasRota />);
    expect(await screen.findByText('Para um dia qualquer')).toBeTruthy();
    expect(screen.getAllByRole('header').map((h) => h.props.children)).toEqual(['Cápsulas do tempo', 'Para abrir', 'Fechadas', 'Abertas', 'As que escrevi']);
    // (A da última secção já não cabe no que o teste desenha: fica para o teste seguinte.)
    expect(ids(/^capsula-k\d$/).slice(0, 3)).toEqual(['capsula-k1', 'capsula-k2', 'capsula-k3']);
    const k1 = within(screen.getByTestId('capsula-k1'));
    expect(k1.getByText('de Marina')).toBeTruthy();
    expect(k1.getByText('Chegou o dia: já a podes abrir')).toBeTruthy();
    expect(within(screen.getByTestId('capsula-k3')).getByText('Aberta a 21 de novembro de 2026')).toBeTruthy();
  });

  it('as que escrevi: para quem são e em que ponto estão', async () => {
    api.capsulas.mockResolvedValue([K6, K5, K7, K4]);
    await montar(<CapsulasRota />);
    expect(await screen.findByText('Para os teus anos')).toBeTruthy();
    expect(screen.getAllByRole('header').map((h) => h.props.children)).toEqual(['Cápsulas do tempo', 'As que escrevi']);
    // Primeiro as que ninguém abriu, pela data; no fim a que já foi aberta.
    expect(ids(/^capsula-k\d$/)).toEqual(['capsula-k5', 'capsula-k7', 'capsula-k4', 'capsula-k6']);
    const k4 = within(screen.getByTestId('capsula-k4'));
    expect(k4.getByText('para Marina')).toBeTruthy();
    expect(k4.getByText(/^Abre a \d+ de \S+ de \d{4}$/)).toBeTruthy();
    expect(within(screen.getByTestId('capsula-k5')).getByText(/^Pode ser aberta desde /)).toBeTruthy();
    expect(within(screen.getByTestId('capsula-k6')).getByText('Aberta a 2 de outubro de 2026')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /^Para os teus anos, para Marina, Abre a / }));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/capsulas/k4');
  });

  it('fechada_nunca_mostra_texto', async () => {
    api.capsulas.mockResolvedValue([K1, K2, K3]);
    await montar(<CapsulasRota />);
    // Só o título, de quem é e quando abre.
    const k2 = within(await screen.findByTestId('capsula-k2'));
    expect(k2.getByText('Para o Dia dos Namorados')).toBeTruthy();
    expect(k2.getByText('de Marina')).toBeTruthy();
    expect(k2.getByText('Abre a 14 de fevereiro de 2027')).toBeTruthy();
    expect(k2.getByTestId('ic-capsula-k2')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /^Para o Dia dos Namorados/ }));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/capsulas/k2');
  });

  it('fechada_nunca_mostra_texto: no ecrã da cápsula, o envelope sem "Abrir"', async () => {
    mockParams.id = 'k2';
    await montar(<CapsulaRota />);
    expect(await screen.findByRole('header', { name: 'Para o Dia dos Namorados' })).toBeTruthy();
    expect(screen.getByText('de Marina')).toBeTruthy();
    expect(screen.getByText('Abre a 14 de fevereiro de 2027')).toBeTruthy();
    expect(screen.getByTestId('ic-envelope')).toBeTruthy();
    expect(screen.queryByTestId('carta')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Abrir' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^(Editar|Apagar)/ })).toBeNull();
  });

  it('a lista nunca mostra a carta de ninguém, nem das minhas', async () => {
    for (const grupo of [
      [K1, K2, K3],
      [K4, K5, K6, K7],
    ]) {
      api.capsulas.mockResolvedValue(grupo);
      const r = await montar(<CapsulasRota />);
      await screen.findByText(grupo[0].titulo);
      for (const c of grupo) {
        expect(screen.getByTestId(`capsula-${c.id}`)).toBeTruthy();
        if (c.texto) expect(screen.queryByText(c.texto)).toBeNull();
      }
      await r.unmount();
    }
  });

  it('sem destinatário (apagou a conta): fica nas que escrevi, sem "para …"', async () => {
    api.capsulas.mockResolvedValue([K7, K4]);
    await montar(<CapsulasRota />);
    const k7 = within(await screen.findByTestId('capsula-k7'));
    expect(k7.getByText('Ficou comigo')).toBeTruthy();
    expect(k7.queryByText(/^para /)).toBeNull();
  });

  it('"Escrever" no cabeçalho leva ao editor', async () => {
    await montar(<CapsulasRota />);
    await screen.findByText('Para um dia qualquer');
    await fireEvent.press(screen.getByRole('button', { name: 'Escrever' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/capsulas/escrever');
  });

  it('sem_par_sem_escrever', async () => {
    mockEspaco.par = null;
    api.capsulas.mockResolvedValue([]);
    await montar(<CapsulasRota />);
    expect(await screen.findByText('As cápsulas são cartas para o teu par')).toBeTruthy();
    expect(screen.getByTestId('convite')).toBeTruthy();
    expect(screen.getByLabelText('Código: K 7 M Q 2 P')).toBeTruthy();
    // A frase do convite é a das cápsulas (não a do diário) e "Quando … entrar" só se diz uma vez.
    expect(screen.getByText('Envia-lhe este código.')).toBeTruthy();
    expect(screen.queryByText(/cada dia passa a ser a dois/)).toBeNull();
    expect(screen.getAllByText(/Quando .* entrar/)).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Escrever' })).toBeNull();
    expect(screen.queryByTestId('lista-vazia')).toBeNull();
  });

  it('sem_par_sem_escrever: a rota de escrever também não abre o editor', async () => {
    mockEspaco.par = null;
    await montar(<EscreverCapsulaRota />);
    expect(await screen.findByText('Convida o teu par primeiro: as cápsulas são para ele ou para ela.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull();
  });

  it('sem cápsulas: convite a escrever a primeira', async () => {
    api.capsulas.mockResolvedValue([]);
    await montar(<CapsulasRota />);
    expect(await screen.findByText('Ainda sem cápsulas')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Primeira cápsula' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/capsulas/escrever');
  });

  it('falha ao carregar: o erro e "Tentar outra vez"', async () => {
    api.capsulas.mockRejectedValueOnce(new ErroApp('rede'));
    await montar(<CapsulasRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar outra vez' }));
    expect(await screen.findByText('Para um dia qualquer')).toBeTruthy();
  });
});

describe('Cápsula', () => {
  it('pronta_nao_mostra_texto_antes_de_abrir', async () => {
    mockParams.id = 'k1';
    await montar(<CapsulaRota />);
    expect(await screen.findByRole('header', { name: 'Para um dia qualquer' })).toBeTruthy();
    // A carta já veio do servidor (pronta), mas ninguém a abriu: só o envelope e "Abrir".
    expect(K1.texto).toBe(SEGREDO);
    expect(screen.queryByText(SEGREDO)).toBeNull();
    expect(screen.queryByTestId('carta')).toBeNull();
    expect(screen.getByTestId('ic-envelope')).toBeTruthy();
    expect(screen.getByText('de Marina')).toBeTruthy();
    expect(api.abrirCapsula).not.toHaveBeenCalled();
    // Só depois de "Abrir" resultar, e com a carta que essa chamada devolve.
    api.abrirCapsula.mockResolvedValue({ ...K1, texto: 'A carta que o abrir devolveu.', abertaEm: '2026-12-18T10:00:00.000Z' });
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir' }));
    expect(await screen.findByText('A carta que o abrir devolveu.')).toBeTruthy();
    expect(screen.queryByText(SEGREDO)).toBeNull();
  });

  it('abrir_mostra_texto', async () => {
    timing = jest.spyOn(Animated, 'timing');
    mockParams.id = 'k1';
    await montar(<CapsulaRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir' }));
    await waitFor(() => expect(api.abrirCapsula).toHaveBeenCalledWith('k1'));
    expect(await screen.findByText(SEGREDO)).toBeTruthy();
    expect(screen.getByText('de Marina · Aberta a 18 de dezembro de 2026')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Abrir' })).toBeNull();
    // Com movimento: sai o envelope e entra a carta, uns 600 ms ao todo.
    await waitFor(() => expect(animacoesDeAbrir()).toHaveLength(2));
    expect(DURACAO_ABRIR).toBe(600);
  });

  it('abrir_mostra_texto: com "reduzir movimento" aparece logo, sem animação', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    timing = jest.spyOn(Animated, 'timing');
    mockParams.id = 'k1';
    await montar(<CapsulaRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir' }));
    expect(await screen.findByText(SEGREDO)).toBeTruthy();
    expect(screen.queryByTestId('envelope')).toBeNull();
    expect(animacoesDeAbrir()).toHaveLength(0);
  });

  it('falha ao abrir: diz o que fazer e a carta continua fechada', async () => {
    api.abrirCapsula.mockRejectedValue(new ErroApp('rede'));
    mockParams.id = 'k1';
    await montar(<CapsulaRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir' }));
    expect(await screen.findByText(/ligação/i)).toBeTruthy();
    expect(screen.queryByText(SEGREDO)).toBeNull();
    expect(screen.getByRole('button', { name: 'Abrir' })).toBeTruthy();
  });

  it('já aberta: a carta logo, sem voltar a abrir', async () => {
    mockParams.id = 'k3';
    await montar(<CapsulaRota />);
    expect(await screen.findByText('Ainda cheira a mar.')).toBeTruthy();
    expect(screen.getByText('de Marina · Aberta a 21 de novembro de 2026')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Abrir' })).toBeNull();
    expect(api.abrirCapsula).not.toHaveBeenCalled();
  });

  it('nao_guarda_em_disco', async () => {
    const guardarEmDisco = jest.spyOn(AsyncStorage, 'setItem');
    api.capsulas.mockResolvedValue([K1, K2, K3]);
    const r = await montar(<CapsulasRota />);
    await screen.findByText('Para um dia qualquer');
    await r.unmount();
    mockParams.id = 'k1';
    await montar(<CapsulaRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir' }));
    expect(await screen.findByText(SEGREDO)).toBeTruthy();
    // A carta aberta fica só no estado do ecrã.
    expect(guardarEmDisco).not.toHaveBeenCalled();
  });

  it('editar_so_editavel', async () => {
    // Minha e ainda dá para mudar: a carta, "Editar" e "Apagar".
    mockParams.id = 'k4';
    const r = await montar(<CapsulaRota />);
    expect(await screen.findByText('Parabéns, meu amor.')).toBeTruthy();
    expect(screen.getByText(/^para Marina · Abre a /)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/nos/capsulas/escrever', params: { id: 'k4' } });
    await r.unmount();

    // Minha, mas o par já a pode abrir: lê-se, já não se edita.
    mockParams.id = 'k5';
    const r2 = await montar(<CapsulaRota />);
    expect(await screen.findByText('Vai correr bem.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    await r2.unmount();

    // Minha e já aberta: é uma memória, nem se edita nem se apaga.
    mockParams.id = 'k6';
    const r3 = await montar(<CapsulaRota />);
    expect(await screen.findByText('Já passou um mês.')).toBeTruthy();
    expect(screen.getByText(/^para Marina · Aberta a 2 de outubro de 2026/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^(Editar|Apagar)/ })).toBeNull();
    await r3.unmount();

    // A rota do editor também não abre o que já não se muda.
    mockParams.id = 'k5';
    await montar(<EscreverCapsulaRota />);
    expect(await screen.findByText('Esta cápsula já está pronta a abrir; já não se muda.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull();
  });

  it('apagar_pronta_por_abrir', async () => {
    // Minha, já pronta para o par e ainda por abrir: não se edita, mas apaga-se (com confirmação na página).
    mockParams.id = 'k5';
    await montar(<CapsulaRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar cápsula' }));
    expect(api.apagarCapsula).not.toHaveBeenCalled();
    expect(await screen.findByRole('header', { name: 'Apagar esta cápsula?' })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('confirmar-apagar'));
    await waitFor(() => expect(api.apagarCapsula).toHaveBeenCalledWith('k5'));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('falha ao apagar: o erro fica à vista e não se sai do ecrã', async () => {
    api.apagarCapsula.mockRejectedValue(new ErroApp('capsula_bloqueada'));
    mockParams.id = 'k5';
    await montar(<CapsulaRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar cápsula' }));
    await fireEvent.press(await screen.findByTestId('confirmar-apagar'));
    expect(await screen.findByText('Esta cápsula já está pronta a abrir; já não se muda.')).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it('sem destinatário: não se edita, mas apaga-se; num espaço fechado, nem uma coisa nem outra', async () => {
    mockParams.id = 'k7';
    const r = await montar(<CapsulaRota />);
    expect(await screen.findByText('Uma carta sem destino.')).toBeTruthy();
    expect(screen.queryByText(/^para /)).toBeNull();
    // Ninguém a vai abrir: fica "Abre a …", nunca "Pode ser aberta desde …".
    expect(screen.getByText(/^Abre a /)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Apagar cápsula' })).toBeTruthy();
    await r.unmount();

    mockEspaco.espaco = { ...ESPACO, fechado: true };
    await montar(<CapsulaRota />);
    expect(await screen.findByText('Uma carta sem destino.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^(Editar|Apagar)/ })).toBeNull();
  });

  it('"Pode ser aberta desde …" segue o servidor (o fuso de quem recebe), não a data do meu telemóvel', async () => {
    // Para mim já é o dia, mas para quem recebe ainda não (ainda a posso mudar): "Abre a …".
    const atras = capsula('k8', { autorId: EU, destinatarioId: PAR, titulo: 'Ainda não', abreEm: daquiA(0), texto: 'a', editavel: true });
    // Para mim é só amanhã, mas quem recebe já a pode abrir: "Pode ser aberta desde …".
    const frente = capsula('k9', { autorId: EU, destinatarioId: PAR, titulo: 'Já pode', abreEm: daquiA(1), texto: 'b' });
    // Sem destinatário e com a data passada: ninguém a abre.
    const semDestino = capsula('k0', { autorId: EU, destinatarioId: null, titulo: 'Sem destino', abreEm: daquiA(-5), texto: 'c' });
    api.capsulas.mockResolvedValue([atras, frente, semDestino]);
    const r = await montar(<CapsulasRota />);
    expect(within(await screen.findByTestId('capsula-k8')).getByText(/^Abre a /)).toBeTruthy();
    expect(within(screen.getByTestId('capsula-k9')).getByText(/^Pode ser aberta desde /)).toBeTruthy();
    expect(within(screen.getByTestId('capsula-k0')).getByText(/^Abre a /)).toBeTruthy();
    await r.unmount();
    mockParams.id = 'k8';
    const r2 = await montar(<CapsulaRota />);
    expect(await screen.findByText(/^para Marina · Abre a /)).toBeTruthy();
    await r2.unmount();
    mockParams.id = 'k9';
    await montar(<CapsulaRota />);
    expect(await screen.findByText(/^para Marina · Pode ser aberta desde /)).toBeTruthy();
  });

  it('uma cápsula que já não existe', async () => {
    mockParams.id = 'k-nao-ha';
    await montar(<CapsulaRota />);
    expect(await screen.findByText('Esta cápsula já não existe.')).toBeTruthy();
  });
});

describe('Escrever uma cápsula', () => {
  it('escrever_valida_datas', async () => {
    await montar(<EscreverCapsulaRota />);
    await screen.findByRole('header', { name: 'Nova cápsula' });
    // Hoje ainda não serve: é de amanhã em diante.
    await escrever('Para os teus anos', 'Parabéns!', paraCampoData(daquiA(0)));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Escolhe uma data entre amanhã e daqui a 10 anos.')).toBeTruthy();
    // Mais de 10 anos também não.
    await fireEvent.changeText(screen.getByLabelText('Abre a'), paraCampoData(daquiA(3660)));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Escolhe uma data entre amanhã e daqui a 10 anos.')).toBeTruthy();
    expect(api.escreverCapsula).not.toHaveBeenCalled();
    // Amanhã já dá.
    await fireEvent.changeText(screen.getByLabelText('Abre a'), paraCampoData(daquiA(1)));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.escreverCapsula).toHaveBeenCalledWith({ titulo: 'Para os teus anos', texto: 'Parabéns!', abreEm: daquiA(1) }));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('sem título, sem carta ou sem data: diz o que falta, sem chamar a api', async () => {
    await montar(<EscreverCapsulaRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Dá-lhe um título.')).toBeTruthy();
    expect(screen.getByText('Escreve pelo menos uma palavra.')).toBeTruthy();
    expect(screen.getByText('Escreve a data assim: 28/11/2026.')).toBeTruthy();
    expect(api.escreverCapsula).not.toHaveBeenCalled();
  });

  it('o contador da carta', async () => {
    await montar(<EscreverCapsulaRota />);
    await fireEvent.changeText(await screen.findByLabelText('Carta'), 'Olá');
    expect(screen.getByTestId('contador').props.children).toBe('3/5000');
  });

  it('editar: começa do que está guardado e grava; a data que não mudou não se volta a verificar', async () => {
    mockParams.id = 'k4';
    await montar(<EscreverCapsulaRota />);
    expect(await screen.findByRole('header', { name: 'Editar cápsula' })).toBeTruthy();
    expect(screen.getByLabelText('Título').props.value).toBe('Para os teus anos');
    expect(screen.getByLabelText('Carta').props.value).toBe('Parabéns, meu amor.');
    await fireEvent.changeText(screen.getByLabelText('Título'), '  Para os teus 35  ');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.editarCapsula).toHaveBeenCalledWith('k4', { titulo: 'Para os teus 35', texto: 'Parabéns, meu amor.', abreEm: K4.abreEm }));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('editar: apagar pede confirmação e volta à lista', async () => {
    mockParams.id = 'k4';
    await montar(<EscreverCapsulaRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar cápsula' }));
    await fireEvent.press(await screen.findByTestId('confirmar-apagar'));
    await waitFor(() => expect(api.apagarCapsula).toHaveBeenCalledWith('k4'));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/nos/capsulas');
  });

  it('o servidor recusa: o erro fica à vista e o editor aberto', async () => {
    api.escreverCapsula.mockRejectedValue(new ErroApp('data_fora_do_limite'));
    await montar(<EscreverCapsulaRota />);
    await screen.findByRole('header', { name: 'Nova cápsula' });
    await escrever('Título', 'Carta', paraCampoData(daquiA(30)));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Escolhe uma data entre amanhã e daqui a 10 anos.')).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});

describe('espaço fechado', () => {
  it('fechado_so_leitura', async () => {
    mockEspaco.espaco = { ...ESPACO, fechado: true };
    const r = await montar(<CapsulasRota />);
    expect(await screen.findByText('Para um dia qualquer')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Escrever' })).toBeNull();
    await r.unmount();

    mockParams.id = 'k4';
    const r2 = await montar(<CapsulaRota />);
    expect(await screen.findByText('Parabéns, meu amor.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^(Editar|Apagar)/ })).toBeNull();
    await r2.unmount();

    const r3 = await montar(<EscreverCapsulaRota />);
    expect(await screen.findByText('Este espaço está só para leitura.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull();
    await r3.unmount();

    delete mockParams.id;
    await montar(<EscreverCapsulaRota />);
    expect(await screen.findByText('Este espaço está só para leitura.')).toBeTruthy();
  });
});
