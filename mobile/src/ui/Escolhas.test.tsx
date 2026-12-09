import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { Escolhas } from './Escolhas';
import { estilo, montar } from './testUtil';

const ITENS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((x) => ({ chave: x, rotulo: `Opção ${x}`, conteudo: <Text>{x}</Text> }));

describe('Escolhas', () => {
  it('células quadradas (mín. 44) por linhas; tocar escolhe', async () => {
    const f = jest.fn();
    await montar(<Escolhas rotulo="Emojis" itens={ITENS} colunas={5} valor="c" aoEscolher={f} />);
    expect(screen.getByRole('radio', { name: 'Opção c' })).toBeChecked();
    const s = estilo(screen.getByRole('radio', { name: 'Opção a' }).props.style);
    expect(s).toMatchObject({ aspectRatio: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' });
    fireEvent.press(screen.getByRole('radio', { name: 'Opção g' }));
    expect(f).toHaveBeenCalledWith('g');
  });
});
