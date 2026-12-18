// Rotas de app/(tabs)/nos/objetivos e /contagens com a `api` falsa (o teste fica fora de app/ para não virar rota).
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import ContagensRota from '../../app/(tabs)/nos/contagens/index';
import EditarContagemRota from '../../app/(tabs)/nos/contagens/editar';
import ObjetivosRota from '../../app/(tabs)/nos/objetivos/index';
import EditarObjetivoRota from '../../app/(tabs)/nos/objetivos/editar';
import type { Contagem, Espaco, Objetivo, Perfil } from '../api';
import { dataEscolhida, escolherData, montar } from '../ui/testUtil';

jest.mock('../api', () => {
  const real = jest.requireActual('../api');
  return {
    ...real,
    api: {
      objetivos: jest.fn(),
      guardarObjetivo: jest.fn(),
      marcarObjetivo: jest.fn(),
      apagarObjetivo: jest.fn(),
      contagens: jest.fn(),
      guardarContagem: jest.fn(),
      apagarContagem: jest.fn(),
    },
  };
});
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
const mockParams: { id?: string } = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => {},
}));
jest.mock('../estado/sessao', () => ({ useSessao: () => ({ userId: 'u-roberto', carregando: false }) }));

const perfil = (userId: string, nome: string): Perfil => ({ userId, nome, tratamento: 'ele', fuso: 'Europe/Lisbon', lembreteAtivo: true, lembreteHora: '21:00' });
const ESPACO: Espaco = { id: 'e1', codigo: 'K7MQ2P', inicioRelacao: null, fechado: false, plano: 'gratis', nome: null, iconeEmoji: null, iconeCor: null, iconeFoto: null };
const mockEspaco = { espaco: ESPACO as Espaco, eu: perfil('u-roberto', 'Roberto'), par: perfil('u-marina', 'Marina') as Perfil | null, recarregar: jest.fn(async () => {}), erro: null };
jest.mock('../estado/espaco', () => ({ useEspaco: () => mockEspaco }));

const { api } = jest.requireMock('../api') as { api: Record<string, jest.Mock> };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** AAAA-MM-DD daqui a `n` dias (na data local); negativo = já passou. */
function daquiA(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return iso(d);
}
/** O mesmo dia e mês de daqui a `n` dias, `anos` anos antes (nunca a 29 de fevereiro). */
function anosAntesDe(n: number, anos: number): { dia: string; faltam: number } {
  let faltam = n;
  if (daquiA(faltam).endsWith('-02-29')) faltam += 1;
  const dia = daquiA(faltam);
  return { dia: `${Number(dia.slice(0, 4)) - anos}${dia.slice(4)}`, faltam };
}

const objetivo = (x: Partial<Objetivo>): Objetivo => ({
  id: 'o1',
  autorId: 'u-roberto',
  titulo: 'Ir a Roma',
  categoria: 'viagem',
  nota: 'Em maio, quando os dias são grandes.',
  dataAlvo: '2027-05-14',
  cumpridoEm: null,
  cumpridoPor: null,
  criadoEm: '2026-12-10T09:00:00.000Z',
  ...x,
});
const O1 = objetivo({});
const O2 = objetivo({ id: 'o2', autorId: 'u-marina', titulo: 'Jantar no Belcanto', categoria: 'encontros', nota: null, dataAlvo: null, criadoEm: '2026-12-09T09:00:00.000Z' });
const O3 = objetivo({
  id: 'o3',
  titulo: 'Pintar a sala',
  categoria: 'casa',
  nota: null,
  dataAlvo: null,
  cumpridoEm: '2026-12-03T18:00:00.000Z',
  cumpridoPor: 'u-marina',
  criadoEm: '2026-11-01T09:00:00.000Z',
});
const OBJETIVOS = [O1, O2, O3];

const contagem = (x: Partial<Contagem>): Contagem => ({ id: 'c1', autorId: 'u-roberto', titulo: 'Roma', dia: daquiA(23), emoji: '✈️', anual: false, ...x });
const ANOS = anosAntesDe(5, 36);
const C1 = contagem({});
const C2 = contagem({ id: 'c2', autorId: 'u-marina', titulo: 'Anos da Marina', dia: ANOS.dia, emoji: '🎂', anual: true });
const C3 = contagem({ id: 'c3', autorId: 'u-marina', titulo: 'Concerto no Coliseu', dia: daquiA(-10), emoji: null });
const C4 = contagem({ id: 'c4', titulo: 'Fim de semana no Gerês', dia: daquiA(-40), emoji: null });
// Como vêm do servidor: pela data guardada.
const CONTAGENS = [C2, C4, C3, C1];

beforeEach(() => {
  jest.clearAllMocks();
  delete mockParams.id;
  mockEspaco.espaco = ESPACO;
  api.objetivos.mockResolvedValue(OBJETIVOS);
  api.marcarObjetivo.mockImplementation(async (id: string, cumprido: boolean) => ({
    ...OBJETIVOS.find((o) => o.id === id)!,
    cumpridoEm: cumprido ? '2026-12-18T10:00:00.000Z' : null,
    cumpridoPor: cumprido ? 'u-roberto' : null,
  }));
  api.guardarObjetivo.mockImplementation(async ({ id, ...o }) => objetivo({ ...o, id: id ?? 'o-novo' }));
  api.apagarObjetivo.mockResolvedValue(undefined);
  api.contagens.mockResolvedValue(CONTAGENS);
  api.guardarContagem.mockImplementation(async ({ id, ...c }) => contagem({ ...c, id: id ?? 'c-nova' }));
  api.apagarContagem.mockResolvedValue(undefined);
});

const ids = (padrao: RegExp) => screen.getAllByTestId(padrao).map((x) => x.props.testID as string);

describe('Objetivos (lista)', () => {
  it('secções Por cumprir e Cumpridos, com a conta no subtítulo', async () => {
    await montar(<ObjetivosRota />);
    expect(await screen.findByText('Ir a Roma')).toBeTruthy();
    expect(screen.getByText('1 de 3 cumpridos')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Por cumprir' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Cumpridos' })).toBeTruthy();
    expect(ids(/^objetivo-o\d$/)).toEqual(['objetivo-o1', 'objetivo-o2', 'objetivo-o3']);
    expect(screen.getByText(/^Até 14 mai/)).toBeTruthy();
    expect(screen.getByText('Em maio, quando os dias são grandes.')).toBeTruthy();
    expect(screen.getByText(/^Cumprido por Marina · 3 dez/)).toBeTruthy();
  });

  it('marcar_pergunta_momento', async () => {
    await montar(<ObjetivosRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Marcar como cumprido: Ir a Roma' }));
    await waitFor(() => expect(api.marcarObjetivo).toHaveBeenCalledWith('o1', true));
    expect(await screen.findByRole('header', { name: 'Cumprido' })).toBeTruthy();
    // O coração vem no ícone da folha (um ❤ escrito no título não passa na verificação visual).
    expect(screen.getByTestId('ic-folha')).toBeTruthy();
    expect(screen.getByText('Guardar «Ir a Roma» como momento?')).toBeTruthy();
    // Já passou para os cumpridos.
    expect(ids(/^objetivo-o\d$/)).toEqual(['objetivo-o2', 'objetivo-o1', 'objetivo-o3']);
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar como momento' }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/momentos/editar', params: { titulo: 'Ir a Roma', categoria: 'Viagem' } });
  });

  it('"Agora não" não faz nada; desmarcar não pergunta', async () => {
    await montar(<ObjetivosRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Marcar como cumprido: Jantar no Belcanto' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Agora não' }));
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Cumprido' })).toBeNull());
    expect(mockRouter.push).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar a pôr por cumprir: Pintar a sala' }));
    await waitFor(() => expect(api.marcarObjetivo).toHaveBeenCalledWith('o3', false));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Marcar como cumprido: Pintar a sala' })).toBeTruthy());
    expect(screen.queryByRole('header', { name: 'Cumprido' })).toBeNull();
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it('se marcar falhar, fica por cumprir e diz o que fazer, sem folha', async () => {
    api.marcarObjetivo.mockRejectedValue(new TypeError('Network request failed'));
    await montar(<ObjetivosRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Marcar como cumprido: Ir a Roma' }));
    expect(await within(screen.getByTestId('objetivo-o1')).findByText(/^Sem ligação/)).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'Cumprido' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Marcar como cumprido: Ir a Roma' })).toBeTruthy();
  });

  it('filtro_categoria', async () => {
    await montar(<ObjetivosRota />);
    await screen.findByText('Ir a Roma');
    await fireEvent.press(screen.getByRole('radio', { name: 'Casa' }));
    expect(ids(/^objetivo-o\d$/)).toEqual(['objetivo-o3']);
    expect(screen.queryByRole('header', { name: 'Por cumprir' })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Marcos' }));
    expect(screen.queryByTestId(/^objetivo-o\d$/)).toBeNull();
    expect(screen.getByText('Nada nesta categoria.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Todos' }));
    expect(ids(/^objetivo-o\d$/)).toHaveLength(3);
  });

  it('o "+" e "Editar" abrem o editor', async () => {
    await montar(<ObjetivosRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Editar: Jantar no Belcanto' }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/nos/objetivos/editar', params: { id: 'o2' } });
    await fireEvent.press(screen.getByRole('button', { name: 'Novo objetivo' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/objetivos/editar');
  });

  it('sem objetivos: convite para o primeiro; erro ao carregar deixa tentar outra vez', async () => {
    api.objetivos.mockResolvedValue([]);
    const r = await montar(<ObjetivosRota />);
    expect(await screen.findByText('Ainda sem objetivos')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Primeiro objetivo' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/objetivos/editar');
    await r.unmount();

    api.objetivos.mockRejectedValueOnce(new TypeError('Network request failed'));
    await montar(<ObjetivosRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar outra vez' }));
    expect(await screen.findByText('Ainda sem objetivos')).toBeTruthy();
  });
});

describe('Editor de objetivos', () => {
  it('novo: título obrigatório; guarda aparado e volta', async () => {
    await montar(<EditarObjetivoRota />);
    expect(await screen.findByRole('header', { name: 'Novo objetivo' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(screen.getByText('Dá um título a este objetivo.')).toBeTruthy();
    expect(api.guardarObjetivo).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Título'), '  Aprender a dançar  ');
    await fireEvent.press(screen.getByRole('radio', { name: 'Marcos' }));
    await escolherData('Data alvo (opcional)', '01/06/2027');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.guardarObjetivo).toHaveBeenCalledWith({ id: undefined, titulo: 'Aprender a dançar', categoria: 'marcos', nota: null, dataAlvo: '2027-06-01' }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  });

  it('editar o do par: começa preenchido e manda o formulário todo (nota e data vazias apagam)', async () => {
    mockParams.id = 'o1';
    await montar(<EditarObjetivoRota />);
    expect(await screen.findByRole('header', { name: 'Editar objetivo' })).toBeTruthy();
    expect(screen.getByLabelText('Título').props.value).toBe('Ir a Roma');
    expect(dataEscolhida('Data alvo (opcional)')).toBe('14/05/2027');
    expect(screen.getByRole('radio', { name: 'Viagem' }).props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.changeText(screen.getByLabelText('Nota (opcional)'), '');
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar a data' }));
    expect(screen.getByRole('button', { name: 'Data alvo (opcional)' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.guardarObjetivo).toHaveBeenCalledWith({ id: 'o1', titulo: 'Ir a Roma', categoria: 'viagem', nota: null, dataAlvo: null }));
  });

  it('apagar_so_quem_criou', async () => {
    mockParams.id = 'o2';
    const r = await montar(<EditarObjetivoRota />);
    expect(await screen.findByDisplayValue('Jantar no Belcanto')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Apagar objetivo' })).toBeNull();
    await r.unmount();

    mockParams.id = 'o1';
    await montar(<EditarObjetivoRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar objetivo' }));
    expect(api.apagarObjetivo).not.toHaveBeenCalled();
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar' }));
    await waitFor(() => expect(api.apagarObjetivo).toHaveBeenCalledWith('o1'));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  });

  it('se gravar falhar, o editor fica aberto com o erro', async () => {
    api.guardarObjetivo.mockRejectedValue(new TypeError('Network request failed'));
    await montar(<EditarObjetivoRota />);
    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Ver a aurora boreal');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText(/^Sem ligação/)).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it('um objetivo que já não existe', async () => {
    mockParams.id = 'o-fantasma';
    await montar(<EditarObjetivoRota />);
    expect(await screen.findByText('Este objetivo já não existe.')).toBeTruthy();
  });
});

describe('Contagens', () => {
  it('contagens_ordem_e_passadas', async () => {
    await montar(<ContagensRota />);
    expect(await screen.findByText('Faltam 23 dias')).toBeTruthy();
    expect(within(screen.getByTestId('contagem-c2')).getByText(`Faltam ${ANOS.faltam} dias`)).toBeTruthy();
    expect(within(screen.getByTestId('contagem-c1')).getByText('Roma')).toBeTruthy();
    expect(within(screen.getByTestId('av-emoji-c1')).getByText('✈️')).toBeTruthy();
    // Próximas pela data que aí vem; depois as que já passaram, da mais recente para a mais antiga.
    expect(ids(/^contagem-c\d$/)).toEqual(['contagem-c2', 'contagem-c1', 'contagem-c3', 'contagem-c4']);
    expect(screen.getByRole('header', { name: 'Já passaram' })).toBeTruthy();
    // Apagar só nas minhas.
    expect(screen.queryByRole('button', { name: 'Apagar: Concerto no Coliseu' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar: Fim de semana no Gerês' }));
    expect(api.apagarContagem).not.toHaveBeenCalled();
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar' }));
    await waitFor(() => expect(api.apagarContagem).toHaveBeenCalledWith('c4'));
    await waitFor(() => expect(screen.queryByTestId('contagem-c4')).toBeNull());
  });

  it('aniversario_automatico_sem_apagar', async () => {
    const inicio = anosAntesDe(10, 3);
    mockEspaco.espaco = { ...ESPACO, inicioRelacao: inicio.dia };
    await montar(<ContagensRota />);
    await screen.findByText('Faltam 23 dias');
    const cartao = screen.getByTestId('contagem-aniversario');
    expect(within(cartao).getByText(`Faltam ${inicio.faltam} dias para fazerem 3 anos`)).toBeTruthy();
    expect(within(cartao).queryByRole('button')).toBeNull();
    // Fica no topo, mesmo com uma contagem mais próxima.
    expect(ids(/^contagem-(aniversario|c\d)$/).slice(0, 2)).toEqual(['contagem-aniversario', 'contagem-c2']);
  });

  it('no próprio dia: "É hoje!" e "Fazem hoje 3 anos", sem emoji escrito no texto', async () => {
    mockEspaco.espaco = { ...ESPACO, inicioRelacao: anosAntesDe(0, 3).dia };
    api.contagens.mockResolvedValue([contagem({ dia: daquiA(0) })]);
    await montar(<ContagensRota />);
    expect(await within(screen.getByTestId('contagem-c1')).findByText('É hoje!')).toBeTruthy();
    expect(within(screen.getByTestId('contagem-aniversario')).getByText('Fazem hoje 3 anos')).toBeTruthy();
  });

  it('sem início da relação não há aniversário; sem nada, convite para a primeira', async () => {
    api.contagens.mockResolvedValue([]);
    await montar(<ContagensRota />);
    expect(await screen.findByText('Ainda sem contagens')).toBeTruthy();
    expect(screen.queryByTestId('contagem-aniversario')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Primeira contagem' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/nos/contagens/editar');
  });

  it('editor: nova contagem com emoji e "Repete todos os anos"', async () => {
    await montar(<EditarContagemRota />);
    expect(await screen.findByRole('header', { name: 'Nova contagem' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(screen.getByText('Dá um título a esta contagem.')).toBeTruthy();
    expect(screen.getByText('Escreve a data da contagem.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Anos do Roberto');
    await escolherData('Data', '13/03/1988');
    await fireEvent.changeText(screen.getByLabelText('Emoji (opcional)'), '🎂');
    await fireEvent.press(screen.getByRole('switch', { name: 'Repete todos os anos' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.guardarContagem).toHaveBeenCalledWith({ id: undefined, titulo: 'Anos do Roberto', dia: '1988-03-13', emoji: '🎂', anual: true }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  });

  it('editor: a do par edita-se mas não se apaga; a minha apaga-se com confirmação', async () => {
    mockParams.id = 'c2';
    const r = await montar(<EditarContagemRota />);
    expect(await screen.findByDisplayValue('Anos da Marina')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Repete todos os anos' }).props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.queryByRole('button', { name: 'Apagar contagem' })).toBeNull();
    await r.unmount();

    mockParams.id = 'c1';
    await montar(<EditarContagemRota />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar contagem' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar' }));
    await waitFor(() => expect(api.apagarContagem).toHaveBeenCalledWith('c1'));
  });
});

describe('Espaço só para leitura', () => {
  it('fechado_so_leitura', async () => {
    mockEspaco.espaco = { ...ESPACO, fechado: true };
    const r = await montar(<ObjetivosRota />);
    expect(await screen.findByText('Ir a Roma')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Novo objetivo' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Marcar como cumprido/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Voltar a pôr por cumprir/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Editar/ })).toBeNull();
    await r.unmount();

    const r2 = await montar(<ContagensRota />);
    expect(await screen.findByText('Faltam 23 dias')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Nova contagem' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Editar/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Apagar/ })).toBeNull();
    await r2.unmount();

    const r3 = await montar(<EditarObjetivoRota />);
    expect(await screen.findByText('Este espaço está só para leitura.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull();
    await r3.unmount();

    mockParams.id = 'c1';
    await montar(<EditarContagemRota />);
    expect(await screen.findByText('Este espaço está só para leitura.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull();
  });
});
