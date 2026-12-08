import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo, Animated, Text } from 'react-native';
import { TEMAS } from '../tema';
import { Botao } from './Botao';
import { Folha, FolhaPainel } from './Folha';
import { estilo, montar } from './testUtil';

const linho = TEMAS.find((t) => t.id === 'linho')!;

/** Folha aberta com um texto "fechar" que a fecha (como faria o ecrã que a usa). */
function Controlo({ titulo }: { titulo: string }) {
  const [v, setV] = useState(true);
  return (
    <>
      <Text onPress={() => setV(false)}>fechar</Text>
      <Folha visivel={v} titulo={titulo} aoFechar={() => setV(false)} />
    </>
  );
}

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

  it('o escape do VoiceOver fecha (como "Agora não"); o corpo é modal para a acessibilidade', async () => {
    const fechar = jest.fn();
    await montar(<Folha visivel titulo="T" aoFechar={fechar} />);
    const corpo = await screen.findByTestId('folha-corpo');
    expect(corpo.props.accessibilityViewIsModal).toBe(true);
    fireEvent(corpo, 'accessibilityEscape');
    expect(fechar).toHaveBeenCalled();
  });

  it('o véu aparece aos poucos e a folha sobe; ao fechar, só sai no fim da animação', async () => {
    jest.useFakeTimers();
    try {
      await montar(<Controlo titulo="Queres saber?" />);
      const corpo = estilo((await screen.findByTestId('folha-corpo')).props.style);
      expect(corpo.transform).toBeDefined();
      expect(estilo(screen.getByTestId('folha-veu', { includeHiddenElements: true }).props.style).opacity).toBe(0);
      await act(async () => jest.advanceTimersByTime(300));
      await act(async () => fireEvent.press(screen.getByText('fechar')));
      // Fica montada enquanto desce; sai no fim da animação.
      expect(screen.getByText('Queres saber?')).toBeTruthy();
      await act(async () => jest.advanceTimersByTime(300));
      expect(screen.queryByText('Queres saber?')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('anima em 250 ms; com "reduzir movimento", em 0', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    await montar(<Folha visivel titulo="T" aoFechar={() => {}} />);
    await act(async () => {});
    expect(timing).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ toValue: 1, duration: 250 }));
    timing.mockClear();
    const spy = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await montar(<Folha visivel titulo="T" aoFechar={() => {}} />);
    await act(async () => {});
    expect(timing).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ toValue: 1, duration: 0 }));
    spy.mockRestore();
    timing.mockRestore();
  });

  it('com "reduzir movimento" fecha logo, sem animação', async () => {
    const spy = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    jest.useFakeTimers();
    try {
      await montar(<Controlo titulo="T" />);
      await act(async () => {});
      await act(async () => fireEvent.press(screen.getByText('fechar')));
      await act(async () => jest.advanceTimersByTime(50));
      expect(screen.queryByText('T')).toBeNull();
    } finally {
      jest.useRealTimers();
      spy.mockRestore();
    }
  });
});

describe('FolhaPainel no escuro', () => {
  it.each(['linho', 'lilas', 'salvia'])('%s: linha de 1 em cima e dos lados (linhaForte) para se separar do véu', async (id) => {
    const tema = TEMAS.find((t) => t.id === id)!;
    await montar(<FolhaPainel titulo="T" testID="painel" />, id, 'escuro');
    const s = estilo((await screen.findByTestId('painel')).props.style);
    expect(s).toMatchObject({ borderWidth: 1, borderBottomWidth: 0, borderColor: tema.escuro.linhaForte });
  });
  it.each(['linho', 'lilas', 'salvia'])('%s: o conteúdo fica a 16 das bordas (a linha de 1 sai do recheio)', async (id) => {
    await montar(<FolhaPainel titulo="T" testID="painel" />, id, 'escuro');
    const s = estilo((await screen.findByTestId('painel')).props.style);
    expect(Number(s.paddingLeft) + Number(s.borderWidth)).toBe(16);
    expect(Number(s.paddingRight) + Number(s.borderWidth)).toBe(16);
  });
  it('no claro não tem linha', async () => {
    await montar(<FolhaPainel titulo="T" testID="painel" />);
    expect(estilo((await screen.findByTestId('painel')).props.style).borderWidth).toBeUndefined();
  });
  it('12 entre o título e o texto', async () => {
    await montar(<FolhaPainel titulo="T" texto="Texto" />);
    expect(estilo((await screen.findByText('Texto')).props.style).marginTop).toBe(12);
  });
});
