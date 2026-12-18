import { fireEvent, screen, within } from '@testing-library/react-native';
import { Text } from 'react-native';
import { EcraLista } from './EcraLista';
import { estilo, montar } from './testUtil';

const secoes = [
  { chave: 'hoje', titulo: null, dados: ['a'] },
  { chave: 'dez', titulo: 'Dezembro 2026', dados: ['b', 'c'] },
];

function lista(extra: Partial<Parameters<typeof EcraLista<string>>[0]> = {}) {
  return (
    <EcraLista<string>
      secoes={secoes}
      chave={(s) => s}
      item={(s) => <Text>{`item ${s}`}</Text>}
      topo={<Text>topo</Text>}
      {...extra}
    />
  );
}

describe('EcraLista', () => {
  it('mostra o topo, os títulos das secções (rótulo) e os itens', async () => {
    await montar(lista());
    expect(await screen.findByText('topo')).toBeTruthy();
    expect(screen.getByText('Dezembro 2026')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Dezembro 2026' })).toBeTruthy();
    for (const s of ['a', 'b', 'c']) expect(screen.getByText(`item ${s}`)).toBeTruthy();
  });

  it('cada bloco fica a 16 das bordas (testID "ecra", medido por npm run visual)', async () => {
    await montar(lista());
    await screen.findByText('topo');
    const blocos = screen.getAllByTestId('ecra');
    expect(blocos.length).toBeGreaterThanOrEqual(5);
    for (const b of blocos) expect(estilo(b.props.style)).toMatchObject({ paddingLeft: 16, paddingRight: 16 });
  });

  it('16 entre cartões; o título do mês fica a 24 do de cima e a 8 do de baixo', async () => {
    await montar(lista());
    const bloco = screen.getAllByTestId('ecra').find((b) => within(b).queryByText('item b'))!;
    expect(estilo(bloco.props.style).paddingBottom).toBe(16);
    expect(estilo(screen.getByText('Dezembro 2026').props.style)).toMatchObject({ marginTop: 8, marginBottom: 8 });
  });

  it('chegar ao fim chama aoChegarAoFim', async () => {
    const f = jest.fn();
    await montar(lista({ aoChegarAoFim: f }));
    fireEvent(screen.getByTestId('ecra-scroll'), 'onEndReached');
    expect(f).toHaveBeenCalled();
  });

  it('sem itens mostra o vazio', async () => {
    await montar(lista({ secoes: [], vazio: <Text>nada</Text> }));
    expect(await screen.findByText('nada')).toBeTruthy();
  });
});
