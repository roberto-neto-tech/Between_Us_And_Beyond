import { fireEvent, screen } from '@testing-library/react-native';
import { BotaoIcone } from './BotaoIcone';
import { estilo, montar } from './testUtil';

describe('BotaoIcone', () => {
  it('tem rótulo acessível e chama aoPremir', async () => {
    const f = jest.fn();
    await montar(<BotaoIcone icone="mais" rotulo="Escrever" aoPremir={f} />);
    fireEvent.press(await screen.findByRole('button', { name: 'Escrever' }));
    expect(f).toHaveBeenCalled();
  });

  it('caixa 40×40, raio 14, centrada por flex (sem padding)', async () => {
    await montar(<BotaoIcone icone="mais" rotulo="Escrever" aoPremir={() => {}} />);
    const s = estilo((await screen.findByTestId('ic-mais')).props.style);
    expect(s).toMatchObject({ width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' });
    expect(s.padding ?? s.paddingTop ?? s.paddingBottom).toBeUndefined();
  });

  it('alvo de toque 44×44 sem mudar o espaço ocupado', async () => {
    await montar(<BotaoIcone icone="mais" rotulo="Escrever" aoPremir={() => {}} />);
    const s = estilo((await screen.findByRole('button', { name: 'Escrever' })).props.style);
    expect(s).toMatchObject({ width: 44, height: 44, margin: -2 });
  });

  it('ícone com 22', async () => {
    await montar(<BotaoIcone icone="fechar" rotulo="Fechar" aoPremir={() => {}} />);
    expect((await screen.findByTestId('ic-fechar-svg', { includeHiddenElements: true })).props).toMatchObject({ width: 22, height: 22 });
  });

  it('gradiente no Lilás', async () => {
    await montar(<BotaoIcone icone="mais" rotulo="Escrever" aoPremir={() => {}} />, 'lilas');
    expect(await screen.findByTestId('botao-gradiente')).toBeTruthy();
  });
});
