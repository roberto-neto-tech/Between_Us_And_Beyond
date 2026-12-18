// Rotas de app/(tabs)/momentos com a `api` falsa (o teste fica fora de app/ para não virar rota).
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import MomentoRota from '../../app/(tabs)/momentos/[id]';
import EditarMomentoRota from '../../app/(tabs)/momentos/editar';
import MomentosRota from '../../app/(tabs)/momentos/index';
import type { Espaco, Momento, Perfil } from '../api';
import { MomentosProvider } from '../momentos/useMomentos';
import { dataEscolhida, escolherData, montar } from '../ui/testUtil';

jest.mock('../api', () => {
  const real = jest.requireActual('../api');
  return {
    ...real,
    api: {
      momentos: jest.fn(),
      guardarMomento: jest.fn(),
      apagarMomento: jest.fn(),
      enviarFoto: jest.fn(),
      apagarFotos: jest.fn(),
      urlsFotos: jest.fn(),
    },
  };
});
jest.mock('../estado/sessao', () => ({ useSessao: () => ({ userId: 'u-roberto', carregando: false }) }));
jest.mock('../lib/avisos', () => ({ aoAtualizarDiario: () => () => {} }));
const mockEscolher = jest.fn();
jest.mock('../momentos/escolherFotos', () => ({ escolherFotos: (max: number) => mockEscolher(max) }));
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
const mockParams: { id?: string; titulo?: string | string[]; categoria?: string | string[] } = {};
// usePreventRemove falso: guarda se está a travar e a função chamada quando uma saída é travada.
const mockTravar = { ativo: false, aoTravar: null as null | ((o: { data: { action: unknown }; repeat: () => void }) => void), libertar: jest.fn() };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => {},
  usePreventRemove: (ativo: boolean, aoTravar: typeof mockTravar.aoTravar) => {
    mockTravar.ativo = ativo;
    mockTravar.aoTravar = aoTravar;
    return mockTravar.libertar;
  },
}));

const perfil = (userId: string, nome: string): Perfil => ({ userId, nome, tratamento: 'ele', fuso: 'Europe/Lisbon', lembreteAtivo: true, lembreteHora: '21:00' });
const espaco: Espaco = { id: 'e1', codigo: 'K7MQ2P', inicioRelacao: null, fechado: false, plano: 'gratis', nome: 'Nosso Caminho', iconeEmoji: null, iconeCor: null, iconeFoto: null };
const mockEspaco = { espaco: espaco as Espaco, eu: perfil('u-roberto', 'Roberto'), par: perfil('u-marina', 'Marina'), recarregar: jest.fn(), erro: null };
jest.mock('../estado/espaco', () => ({ useEspaco: () => mockEspaco }));

const { api } = jest.requireMock('../api') as { api: Record<string, jest.Mock> };

const momento = (x: Partial<Momento>): Momento => ({
  id: 'm1',
  autorId: 'u-roberto',
  titulo: 'Jantar no Alameda 10',
  dia: '2026-11-28',
  categoria: 'Restaurante',
  local: 'Porto',
  texto: 'Pedimos o arroz de pato e ficámos até fecharem.',
  fotos: ['e1/u-roberto/a.jpg', 'e1/u-roberto/b.jpg'],
  extra: {},
  ...x,
});
const LISTA = [
  momento({}),
  momento({ id: 'm2', autorId: 'u-marina', titulo: 'Praia da Luz', dia: '2025-08-15', categoria: 'Passeio', local: null, texto: null, fotos: [] }),
];

const comEstado = (ui: ReactElement) => montar(<MomentosProvider espacoId="e1">{ui}</MomentosProvider>);

beforeEach(() => {
  jest.clearAllMocks();
  for (const k of Object.keys(mockParams)) delete mockParams[k as keyof typeof mockParams];
  mockEspaco.espaco = espaco;
  mockTravar.ativo = false;
  mockTravar.aoTravar = null;
  api.momentos.mockResolvedValue(LISTA);
  api.urlsFotos.mockImplementation(async (cs: string[]) => Object.fromEntries(cs.map((c) => [c, `https://x/${c}`])));
  api.apagarFotos.mockResolvedValue(undefined);
  api.apagarMomento.mockResolvedValue(undefined);
  let n = 0;
  api.enviarFoto.mockImplementation(async () => `e1/u-roberto/novo${++n}.jpg`);
  api.guardarMomento.mockImplementation(async ({ id, ...m }) => momento({ ...m, id: id ?? 'm-novo' }));
  mockEscolher.mockResolvedValue([]);
});

describe('Lista de momentos', () => {
  it('título, contagem e cartões por data (o ano só nos outros anos)', async () => {
    await comEstado(<MomentosRota />);
    expect(await screen.findByText('2 momentos guardados')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Momentos' })).toBeTruthy();
    expect(screen.getByText(/^Restaurante · Porto · 28 nov/)).toBeTruthy();
    expect(screen.getByText('Passeio · 15 ago 2025')).toBeTruthy();
    // Só o momento com fotos tem capa.
    expect(screen.getAllByTestId('capa')).toHaveLength(1);
  });

  it('o "+" do cabeçalho abre o editor e tocar num cartão abre o momento', async () => {
    await comEstado(<MomentosRota />);
    await screen.findByText('2 momentos guardados');
    await fireEvent.press(screen.getByRole('button', { name: 'Novo momento' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/momentos/editar');
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir: Praia da Luz' }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/momentos/[id]', params: { id: 'm2' } });
  });

  it('play/pausa das fotos no cabeçalho (começa nos Parâmetros); toque longo abre os Parâmetros', async () => {
    await comEstado(<MomentosRota />);
    await screen.findByText('2 momentos guardados');
    // Parâmetros por defeito: slides desligados.
    await fireEvent.press(screen.getByRole('button', { name: 'Pôr as fotos a passar' }));
    expect(screen.getByRole('button', { name: 'Pôr as fotos em pausa' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Pôr as fotos em pausa' }));
    await fireEvent(screen.getByRole('button', { name: 'Pôr as fotos a passar' }), 'longPress');
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/parametros');
  });

  it('sem momentos com mais de uma foto, não há play/pausa', async () => {
    api.momentos.mockResolvedValue([LISTA[1]]);
    await comEstado(<MomentosRota />);
    await screen.findByText('1 momento guardado');
    expect(screen.queryByTestId('botao-slides')).toBeNull();
  });

  it('sem momentos: convite para o primeiro', async () => {
    api.momentos.mockResolvedValue([]);
    await comEstado(<MomentosRota />);
    expect(await screen.findByText('Ainda não há momentos')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar o primeiro' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/momentos/editar');
  });

  it('erro ao carregar: diz o que fazer e deixa tentar outra vez', async () => {
    api.momentos.mockRejectedValueOnce(new TypeError('Network request failed'));
    await comEstado(<MomentosRota />);
    expect(await screen.findByText('Sem ligação. Tenta outra vez quando tiveres rede.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar outra vez' }));
    expect(await screen.findByText('2 momentos guardados')).toBeTruthy();
  });
});

describe('Detalhe do momento', () => {
  it('meu: galeria, data por extenso, local, texto, Editar e Apagar', async () => {
    mockParams.id = 'm1';
    await comEstado(<MomentoRota />);
    expect(await screen.findByRole('header', { name: 'Jantar no Alameda 10' })).toBeTruthy();
    expect(screen.getByText('28 de novembro de 2026')).toBeTruthy();
    expect(screen.getByText('Porto')).toBeTruthy();
    expect(screen.getByText('Guardado por ti')).toBeTruthy();
    expect(screen.getByRole('image', { name: 'Foto 2 de 2' })).toBeTruthy();
    await waitFor(() => expect(api.urlsFotos).toHaveBeenCalledWith(['e1/u-roberto/b.jpg']));
    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/momentos/editar', params: { id: 'm1' } });
    expect(screen.getByRole('button', { name: 'Apagar momento' })).toBeTruthy();
  });

  it('do par: sem Editar nem Apagar', async () => {
    mockParams.id = 'm2';
    await comEstado(<MomentoRota />);
    expect(await screen.findByText('Guardado por Marina')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Apagar momento' })).toBeNull();
  });

  it('apagar pede confirmação no próprio ecrã; Cancelar não apaga', async () => {
    mockParams.id = 'm1';
    await comEstado(<MomentoRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar momento' }));
    expect(await screen.findByRole('header', { name: 'Apagar este momento?' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(api.apagarMomento).not.toHaveBeenCalled();
  });

  it('confirmar apaga o momento, depois as fotos, e volta à lista', async () => {
    mockParams.id = 'm1';
    await comEstado(<MomentoRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar momento' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar' }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(api.apagarMomento).toHaveBeenCalledWith('m1');
    expect(api.apagarFotos).toHaveBeenCalledWith(['e1/u-roberto/a.jpg', 'e1/u-roberto/b.jpg']);
  });

  it('depois de apagar, "já não existe" não pisca enquanto o ecrã sai', async () => {
    mockParams.id = 'm1';
    await comEstado(<MomentoRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar momento' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar' }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(screen.queryByText('Este momento já não existe.')).toBeNull();
    expect(screen.getByRole('header', { name: 'Jantar no Alameda 10' })).toBeTruthy();
  });

  it('se apagar falhar, a folha fica aberta com o erro', async () => {
    api.apagarMomento.mockRejectedValue(new TypeError('Network request failed'));
    mockParams.id = 'm1';
    await comEstado(<MomentoRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar momento' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar' }));
    expect(await screen.findByText('Sem ligação. Tenta outra vez quando tiveres rede.')).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();
    expect(api.apagarFotos).not.toHaveBeenCalled();
  });

  it('um momento que já não existe', async () => {
    mockParams.id = 'nao-existe';
    await comEstado(<MomentoRota />);
    expect(await screen.findByText('Este momento já não existe.')).toBeTruthy();
  });
});

describe('Editor de momentos', () => {
  const fotos = (n: number) => Array.from({ length: n }, (_, i) => ({ chave: `f${i}`, tipo: 'nova' as const, uri: `file:///${i}.heic`, largura: 4032 }));

  it('título obrigatório (a data começa em hoje, no calendário)', async () => {
    await comEstado(<EditarMomentoRota />);
    expect(await screen.findByRole('header', { name: 'Novo momento' })).toBeTruthy();
    expect(dataEscolhida('Data')).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(screen.getByText('Dá um título a este momento.')).toBeTruthy();
    expect(screen.getByText('Corrige o título ou a data lá em cima.')).toBeTruthy();
    expect(api.guardarMomento).not.toHaveBeenCalled();
  });

  it('as categorias já usadas aparecem primeiro nas sugestões, sem repetir as fixas', async () => {
    api.momentos.mockResolvedValue([...LISTA, momento({ id: 'm3', categoria: 'Concerto', dia: '2026-12-01', fotos: [] })]);
    await comEstado(<EditarMomentoRota />);
    await screen.findByRole('header', { name: 'Novo momento' });
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Concerto' })).toBeTruthy());
    const nomes = screen.getAllByRole('radio').map((r) => r.props.accessibilityLabel);
    expect(nomes).toEqual(['Concerto', 'Restaurante', 'Passeio', 'Viagem', 'Data especial', 'Casa']);
    await fireEvent.press(screen.getByRole('radio', { name: 'Concerto' }));
    expect(screen.getByTestId('campo-categoria').props.value).toBe('Concerto');
  });

  it('editor_pre_preenchido', async () => {
    // Vem de um objetivo cumprido: /momentos/editar?titulo=Ir%20a%20Roma&categoria=Viagem
    mockParams.titulo = 'Ir a Roma';
    mockParams.categoria = 'Viagem';
    await comEstado(<EditarMomentoRota />);
    expect(await screen.findByRole('header', { name: 'Novo momento' })).toBeTruthy();
    expect(screen.getByLabelText('Título').props.value).toBe('Ir a Roma');
    expect(screen.getByLabelText('Categoria').props.value).toBe('Viagem');
    const hoje = new Date();
    const dd = String(hoje.getDate()).padStart(2, '0');
    const mm = String(hoje.getMonth() + 1).padStart(2, '0');
    expect(dataEscolhida('Data')).toBe(`${dd}/${mm}/${hoje.getFullYear()}`);
    // O que veio preenchido não conta como alteração por guardar.
    expect(mockTravar.ativo).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.guardarMomento).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'Ir a Roma', categoria: 'Viagem' })));
  });

  it('parâmetros repetidos no endereço: vale o primeiro', async () => {
    mockParams.titulo = ['Ir a Roma', 'Outro'];
    mockParams.categoria = ['Viagem', 'Casa'];
    await comEstado(<EditarMomentoRota />);
    expect((await screen.findByLabelText('Título')).props.value).toBe('Ir a Roma');
    expect(screen.getByLabelText('Categoria').props.value).toBe('Viagem');
  });

  it('a editar um momento, o pré-preenchimento não conta', async () => {
    mockParams.id = 'm1';
    mockParams.titulo = 'Ir a Roma';
    mockParams.categoria = 'Viagem';
    await comEstado(<EditarMomentoRota />);
    expect(await screen.findByDisplayValue('Jantar no Alameda 10')).toBeTruthy();
    expect(screen.getByLabelText('Categoria').props.value).toBe('Restaurante');
  });

  it('guardar: envia as fotos novas, grava e abre o momento', async () => {
    mockEscolher.mockResolvedValue(fotos(2));
    await comEstado(<EditarMomentoRota />);
    await fireEvent.changeText(await screen.findByLabelText('Título'), '  Praia da Luz ');
    await escolherData('Data', '15/08/2025');
    await fireEvent.press(screen.getByRole('radio', { name: 'Passeio' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar fotos' }));
    expect(mockEscolher).toHaveBeenCalledWith(10);
    expect(await screen.findByText('2/10')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: '/momentos/[id]', params: { id: 'm-novo' } }));
    expect(api.enviarFoto).toHaveBeenCalledWith('file:///0.heic', 4032);
    expect(api.guardarMomento).toHaveBeenCalledWith({
      id: undefined,
      titulo: 'Praia da Luz',
      dia: '2025-08-15',
      categoria: 'Passeio',
      local: null,
      texto: null,
      fotos: ['e1/u-roberto/novo1.jpg', 'e1/u-roberto/novo2.jpg'],
      extra: {},
    });
  });

  it('tirar uma foto antes de guardar', async () => {
    mockEscolher.mockResolvedValue(fotos(3));
    await comEstado(<EditarMomentoRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Adicionar fotos' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Remover a foto 2' }));
    expect(screen.getByText('2/10')).toBeTruthy();
  });

  it('máximo de 10 fotos: a escolha só pede as que cabem e o "Adicionar" desaparece', async () => {
    mockEscolher.mockResolvedValueOnce(fotos(7)).mockResolvedValueOnce(fotos(5).map((f) => ({ ...f, chave: `${f.chave}b` })));
    await comEstado(<EditarMomentoRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Adicionar fotos' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Adicionar fotos' }));
    expect(mockEscolher).toHaveBeenLastCalledWith(3);
    expect(await screen.findByText('10/10')).toBeTruthy();
    expect(screen.getByText('Só cabem 10 fotos por momento: ficaram as primeiras.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Adicionar fotos' })).toBeNull();
  });

  it('se o envio de uma foto falhar: nada fica guardado e diz o que fazer', async () => {
    mockEscolher.mockResolvedValue(fotos(2));
    api.enviarFoto.mockResolvedValueOnce('e1/u-roberto/novo1.jpg').mockRejectedValueOnce(new TypeError('Network request failed'));
    await comEstado(<EditarMomentoRota />);
    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Praia');
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar fotos' }));
    await screen.findByText('2/10');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('As fotos não foram enviadas e nada ficou guardado. Confirma a ligação e tenta outra vez.')).toBeTruthy();
    expect(api.apagarFotos).toHaveBeenCalledWith(['e1/u-roberto/novo1.jpg']);
    expect(api.guardarMomento).not.toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('se gravar falhar, apaga as fotos novas e mostra o erro', async () => {
    mockEscolher.mockResolvedValue(fotos(1));
    api.guardarMomento.mockRejectedValue(new TypeError('Network request failed'));
    await comEstado(<EditarMomentoRota />);
    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Praia');
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar fotos' }));
    await screen.findByText('1/10');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Sem ligação. Tenta outra vez quando tiveres rede.')).toBeTruthy();
    expect(api.apagarFotos).toHaveBeenCalledWith(['e1/u-roberto/novo1.jpg']);
  });

  it('editar o meu: começa preenchido e volta ao detalhe ao guardar', async () => {
    mockParams.id = 'm1';
    await comEstado(<EditarMomentoRota />);
    expect(await screen.findByRole('header', { name: 'Editar momento' })).toBeTruthy();
    expect(screen.getByLabelText('Título').props.value).toBe('Jantar no Alameda 10');
    expect(dataEscolhida('Data')).toBe('28/11/2026');
    expect(screen.getByText('2/10')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Remover a foto 1' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(api.guardarMomento).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1', fotos: ['e1/u-roberto/b.jpg'] }));
    expect(api.apagarFotos).toHaveBeenCalledWith(['e1/u-roberto/a.jpg']);
  });

  it('sair sem alterações não pergunta nada', async () => {
    await comEstado(<EditarMomentoRota />);
    await screen.findByRole('header', { name: 'Novo momento' });
    expect(mockTravar.ativo).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('sair com alterações (botão ou gesto) pergunta numa folha: continuar ou sair', async () => {
    const repetir = jest.fn();
    await comEstado(<EditarMomentoRota />);
    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Praia');
    await waitFor(() => expect(mockTravar.ativo).toBe(true));
    // A saída (botão "Fechar", gesto ou voltar do Android) é travada pelo usePreventRemove.
    await act(async () => mockTravar.aoTravar?.({ data: { action: { type: 'GO_BACK' } }, repeat: repetir }));
    expect(await screen.findByRole('header', { name: 'Sair sem guardar?' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar a editar' }));
    expect(repetir).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Título').props.value).toBe('Praia');
    await act(async () => mockTravar.aoTravar?.({ data: { action: { type: 'GO_BACK' } }, repeat: repetir }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Sair' }));
    expect(mockTravar.libertar).toHaveBeenCalled();
    expect(repetir).toHaveBeenCalledTimes(1);
  });

  it('fotos novas também contam como alterações', async () => {
    mockEscolher.mockResolvedValue(fotos(1));
    await comEstado(<EditarMomentoRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Adicionar fotos' }));
    await waitFor(() => expect(mockTravar.ativo).toBe(true));
  });

  it('depois de guardar, sair já não é travado', async () => {
    await comEstado(<EditarMomentoRota />);
    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Praia');
    await waitFor(() => expect(mockTravar.ativo).toBe(true));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalled());
    expect(mockTravar.libertar).toHaveBeenCalled();
    expect(mockTravar.ativo).toBe(false);
  });

  it('espaço só para leitura: não abre o editor e diz porquê', async () => {
    mockEspaco.espaco = { ...espaco, fechado: true };
    mockParams.id = 'm1';
    await comEstado(<EditarMomentoRota />);
    expect(await screen.findByText('Este espaço está só para leitura.')).toBeTruthy();
    expect(screen.queryByText('Só quem guardou este momento o pode editar.')).toBeNull();
  });

  it('o do par não se edita', async () => {
    mockParams.id = 'm2';
    await comEstado(<EditarMomentoRota />);
    expect(await screen.findByText('Só quem guardou este momento o pode editar.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull();
  });
});
