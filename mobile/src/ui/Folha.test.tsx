import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { TEMAS } from '../tema';
import { Botao } from './Botao';
import { Folha, FolhaPainel } from './Folha';
import { estilo, montar } from './testUtil';

const linho = TEMAS.find((t) => t.id === 'linho')!;

describe('FolhaPainel', () => {
  it('mostra título (cabeçalho), texto, ícone e ações', async () => {
    await montar(
      <FolhaPainel titulo="Queres saber?" texto="Explicação curta." icone="sino">
        <Botao titulo="Sim" aoPremir={() => {}} />
      </FolhaPainel>,
    );
    expect(await screen.findByRole('header', { name: 'Queres saber?' })).toBeTruthy();
    expect(screen.getByText('Explicação curta.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sim' })).toBeTruthy();
    expect(screen.getByTestId('ic-folha-svg', { includeHiddenElements: true }).props).toMatchObject({ width: 22, height: 22 });
  });

  it('caixa do ícone 48 centrada por flex, fundo destaqueSuave', async () => {
    await montar(<FolhaPainel titulo="T" icone="sino" />);
    const s = estilo((await screen.findByTestId('ic-folha')).props.style);
    expect(s).toMatchObject({ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: linho.claro.destaqueSuave });
    expect(s.padding ?? s.paddingTop).toBeUndefined();
  });

  it('cartão com cantos de cima 24, margens de 16 e área segura em baixo (34 + 16)', async () => {
    await montar(<FolhaPainel titulo="T" testID="painel" />);
    const s = estilo((await screen.findByTestId('painel')).props.style);
    expect(s).toMatchObject({
      backgroundColor: linho.claro.cartao,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingLeft: 16,
      paddingRight: 16,
      paddingBottom: 34 + 16,
    });
  });

  it('sem ícone não mostra a caixa', async () => {
    await montar(<FolhaPainel titulo="T" />);
    await screen.findByText('T');
    expect(screen.queryByTestId('ic-folha')).toBeNull();
  });
});

describe('Folha', () => {
  it('fechada não mostra nada', async () => {
    await montar(
      <Folha visivel={false} titulo="Queres saber?" aoFechar={() => {}}>
        <Text>Ações</Text>
      </Folha>,
    );
    expect(screen.queryByText('Queres saber?')).toBeNull();
  });

  it('aberta mostra o painel; tocar no véu fecha', async () => {
    const fechar = jest.fn();
    await montar(
      <Folha visivel titulo="Queres saber?" aoFechar={fechar}>
        <Text>Ações</Text>
      </Folha>,
    );
    expect(await screen.findByText('Queres saber?')).toBeTruthy();
    expect(screen.getByText('Ações')).toBeTruthy();
    const v = screen.getByTestId('folha-veu', { includeHiddenElements: true });
    expect(estilo(v.props.style).backgroundColor).toBe('rgba(29,27,25,0.4)');
    fireEvent(v, 'responderRelease');
    expect(fechar).toHaveBeenCalled();
  });
});
