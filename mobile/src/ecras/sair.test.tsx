// Rota "Sair do espaço" / "Apagar a minha conta" com a `api` falsa.
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import SairRota from '../../app/(tabs)/nos/sair';
import { ErroApp, type Espaco, type Perfil } from '../api';
import { montar } from '../ui/testUtil';

jest.mock('../api', () => {
  const real = jest.requireActual('../api');
  return {
    ...real,
    api: {
      exportarMeusDados: jest.fn(),
      urlsFotos: jest.fn(),
      sairDoEspaco: jest.fn(),
      apagarConta: jest.fn(),
      apagarPedeApple: jest.fn(),
      terminarSessao: jest.fn(),
    },
  };
});
jest.mock('../lib/copia', () => ({
  ...jest.requireActual('../lib/copia'),
  descarregarFoto: jest.fn(async () => 'b2xh'),
  guardarEPartilhar: jest.fn(async () => {}),
}));
jest.mock('expo-file-system', () => ({ File: jest.fn(), Paths: { cache: 'cache://' } }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
let mockModo: string | undefined = 'sair';
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({ modo: mockModo }) }));

const EU: Perfil = { userId: 'u1', nome: 'Rui', tratamento: 'ele', fuso: 'Europe/Lisbon', lembreteAtivo: true, lembreteHora: '21:00' };
const PAR: Perfil = { ...EU, userId: 'u2', nome: 'Ana', tratamento: 'ela' };
const ESPACO: Espaco = { id: 'e1', codigo: 'ABC234', inicioRelacao: null, fechado: false, plano: 'gratis', nome: null, iconeEmoji: null, iconeCor: null, iconeFoto: 'e1/u1/icone-c.jpg' };
const mockEspaco = { eu: EU, par: PAR, espaco: ESPACO, recarregar: jest.fn(async () => {}) };
jest.mock('../estado/espaco', () => ({ useEspaco: () => mockEspaco }));

const { api } = jest.requireMock('../api') as { api: Record<string, jest.Mock> };
const copia = jest.requireMock('../lib/copia') as { guardarEPartilhar: jest.Mock; descarregarFoto: jest.Mock };

const final = (nome: string) => screen.getByRole('button', { name: nome });

beforeEach(() => {
  jest.clearAllMocks();
  mockModo = 'sair';
  api.sairDoEspaco.mockResolvedValue(undefined);
  api.apagarConta.mockResolvedValue(undefined);
  api.apagarPedeApple.mockResolvedValue(false);
  api.terminarSessao.mockResolvedValue(undefined);
  api.exportarMeusDados.mockResolvedValue({ diary: [], moments: [{ id: 'm1', photos: ['e1/u1/a.jpg'] }] });
  api.urlsFotos.mockImplementation(async (c: string[]) => Object.fromEntries(c.map((x) => [x, `https://exemplo.test/${x}`])));
});

describe('Sair do espaço', () => {
  it('o botão final fica desativado até se escrever SAIR; depois chama sairDoEspaco uma vez e recarrega', async () => {
    await montar(<SairRota />);
    expect(screen.getByText('A Ana fica com o que escreveu')).toBeTruthy();
    expect(final('Sair do espaço')).toBeDisabled();
    await fireEvent.press(final('Sair do espaço'));
    await fireEvent.changeText(screen.getByLabelText('Escreve SAIR para confirmar'), 'SAI');
    expect(final('Sair do espaço')).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Escreve SAIR para confirmar'), 'SAIR');
    expect(final('Sair do espaço')).not.toBeDisabled();
    expect(api.sairDoEspaco).not.toHaveBeenCalled();
    await fireEvent.press(final('Sair do espaço'));
    await waitFor(() => expect(mockEspaco.recarregar).toHaveBeenCalledTimes(1));
    expect(api.sairDoEspaco).toHaveBeenCalledTimes(1);
    expect(api.apagarConta).not.toHaveBeenCalled();
  });

  it('aceita a palavra em minúsculas e com espaços à volta', async () => {
    await montar(<SairRota />);
    await fireEvent.changeText(screen.getByLabelText('Escreve SAIR para confirmar'), '  sair ');
    expect(final('Sair do espaço')).not.toBeDisabled();
  });

  it('dois toques seguidos só saem uma vez', async () => {
    let soltar: () => void = () => {};
    api.sairDoEspaco.mockImplementation(() => new Promise<void>((r) => (soltar = r)));
    await montar(<SairRota />);
    await fireEvent.changeText(screen.getByLabelText('Escreve SAIR para confirmar'), 'SAIR');
    const b = final('Sair do espaço');
    await fireEvent.press(b);
    await fireEvent.press(b);
    expect(api.sairDoEspaco).toHaveBeenCalledTimes(1);
    soltar();
    await waitFor(() => expect(mockEspaco.recarregar).toHaveBeenCalled());
  });

  it('se sair falhar, diz o que fazer, não recarrega e deixa tentar outra vez', async () => {
    api.sairDoEspaco.mockRejectedValueOnce(new ErroApp('rede'));
    await montar(<SairRota />);
    await fireEvent.changeText(screen.getByLabelText('Escreve SAIR para confirmar'), 'SAIR');
    await fireEvent.press(final('Sair do espaço'));
    expect(await screen.findByText('Sem ligação. Tenta outra vez quando tiveres rede.')).toBeTruthy();
    expect(mockEspaco.recarregar).not.toHaveBeenCalled();
    await fireEvent.press(final('Sair do espaço'));
    await waitFor(() => expect(mockEspaco.recarregar).toHaveBeenCalled());
    expect(api.sairDoEspaco).toHaveBeenCalledTimes(2);
  });

  it('"Descarregar uma cópia": exporta, vai buscar as minhas fotos e partilha o ZIP com a data de hoje', async () => {
    await montar(<SairRota />);
    await fireEvent.press(screen.getByRole('button', { name: 'Descarregar uma cópia' }));
    expect(await screen.findByText('Cópia pronta. Guarda-a num sítio seguro.')).toBeTruthy();
    expect(api.urlsFotos).toHaveBeenCalledWith(['e1/u1/a.jpg', 'e1/u1/icone-c.jpg']);
    expect(copia.descarregarFoto).toHaveBeenCalledTimes(2);
    expect(copia.guardarEPartilhar).toHaveBeenCalledTimes(1);
    expect(copia.guardarEPartilhar.mock.calls[0][1]).toMatch(/^between-us-and-beyond-copia-\d{4}-\d{2}-\d{2}\.zip$/);
    expect(api.sairDoEspaco).not.toHaveBeenCalled();
  });

  it('se a cópia falhar (uma foto que não veio), diz o que fazer e não partilha nada', async () => {
    copia.descarregarFoto.mockRejectedValueOnce(new Error('Network request failed'));
    await montar(<SairRota />);
    await fireEvent.press(screen.getByRole('button', { name: 'Descarregar uma cópia' }));
    expect(await screen.findByText('A cópia não ficou pronta. Confirma a ligação e tenta outra vez. Nada foi apagado.')).toBeTruthy();
    expect(copia.guardarEPartilhar).not.toHaveBeenCalled();
    expect(api.sairDoEspaco).not.toHaveBeenCalled();
  });

  it('se o telemóvel não partilha ficheiros, diz isso (tentar outra vez não ajuda)', async () => {
    copia.guardarEPartilhar.mockRejectedValueOnce(new ErroApp('copia_indisponivel'));
    await montar(<SairRota />);
    await fireEvent.press(screen.getByRole('button', { name: 'Descarregar uma cópia' }));
    expect(await screen.findByText('Este telemóvel não consegue partilhar ficheiros. Tenta noutro aparelho.')).toBeTruthy();
    expect(screen.queryByText(/A cópia não ficou pronta/)).toBeNull();
  });

  it('se já tinha saído (sem_espaco), recarrega na mesma e não mostra erro', async () => {
    api.sairDoEspaco.mockRejectedValueOnce(new ErroApp('sem_espaco'));
    await montar(<SairRota />);
    await fireEvent.changeText(screen.getByLabelText('Escreve SAIR para confirmar'), 'SAIR');
    await fireEvent.press(final('Sair do espaço'));
    await waitFor(() => expect(mockEspaco.recarregar).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/Ainda não tens um espaço/)).toBeNull();
    expect(screen.queryByText(/Tenta outra vez/)).toBeNull();
  });

  it('o ícone do espaço só entra na cópia se a foto for minha', async () => {
    mockEspaco.espaco = { ...ESPACO, iconeFoto: 'e1/u2/icone-d.jpg' };
    await montar(<SairRota />);
    await fireEvent.press(screen.getByRole('button', { name: 'Descarregar uma cópia' }));
    await waitFor(() => expect(copia.guardarEPartilhar).toHaveBeenCalled());
    expect(api.urlsFotos).toHaveBeenCalledWith(['e1/u1/a.jpg']);
    mockEspaco.espaco = ESPACO;
  });
});

describe('Apagar a minha conta', () => {
  beforeEach(() => {
    mockModo = 'apagar';
  });

  it('só APAGAR ativa o botão; depois apaga a conta uma vez e termina a sessão', async () => {
    await montar(<SairRota />);
    expect(final('Apagar a minha conta')).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Escreve APAGAR para confirmar'), 'SAIR');
    expect(final('Apagar a minha conta')).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Escreve APAGAR para confirmar'), 'apagar');
    await fireEvent.press(final('Apagar a minha conta'));
    await waitFor(() => expect(api.terminarSessao).toHaveBeenCalledTimes(1));
    expect(api.apagarConta).toHaveBeenCalledTimes(1);
    expect(api.sairDoEspaco).not.toHaveBeenCalled();
  });

  it('conta Apple no iPhone: avisa antes que a folha da Apple vai aparecer e que fechá-la não trava', async () => {
    api.apagarPedeApple.mockResolvedValue(true);
    await montar(<SairRota />);
    const aviso = await screen.findByTestId('aviso-apple');
    expect(aviso).toHaveTextContent(/aparece a folha da Apple/);
    expect(aviso).toHaveTextContent(/Se a fechares, a conta é apagada na mesma\./);
  });

  it('as outras contas não veem o aviso da Apple, nem se não der para saber', async () => {
    await montar(<SairRota />);
    await waitFor(() => expect(api.apagarPedeApple).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('aviso-apple')).toBeNull();
    api.apagarPedeApple.mockRejectedValue(new ErroApp('rede'));
    await montar(<SairRota />);
    await waitFor(() => expect(api.apagarPedeApple).toHaveBeenCalledTimes(2));
    expect(screen.queryByTestId('aviso-apple')).toBeNull();
  });

  it('a sair do espaço não se pergunta nem se mostra o aviso da Apple', async () => {
    mockModo = 'sair';
    api.apagarPedeApple.mockResolvedValue(true);
    await montar(<SairRota />);
    expect(api.apagarPedeApple).not.toHaveBeenCalled();
    expect(screen.queryByTestId('aviso-apple')).toBeNull();
  });

  it('se terminar a sessão falhar depois de a conta ser apagada, ignora e não mostra erro', async () => {
    api.terminarSessao.mockRejectedValueOnce(new ErroApp('rede'));
    await montar(<SairRota />);
    await fireEvent.changeText(screen.getByLabelText('Escreve APAGAR para confirmar'), 'APAGAR');
    await fireEvent.press(final('Apagar a minha conta'));
    await waitFor(() => expect(api.terminarSessao).toHaveBeenCalledTimes(1));
    expect(api.apagarConta).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Sem ligação/)).toBeNull();
    expect(screen.queryByText(/Tenta outra vez/)).toBeNull();
  });

  it('se apagar falhar, não termina a sessão e diz o que fazer', async () => {
    api.apagarConta.mockRejectedValue(new ErroApp('falhou'));
    await montar(<SairRota />);
    await fireEvent.changeText(screen.getByLabelText('Escreve APAGAR para confirmar'), 'APAGAR');
    await fireEvent.press(final('Apagar a minha conta'));
    expect(await screen.findByText('Não foi possível concluir. Tenta outra vez dentro de instantes.')).toBeTruthy();
    expect(api.terminarSessao).not.toHaveBeenCalled();
  });
});
