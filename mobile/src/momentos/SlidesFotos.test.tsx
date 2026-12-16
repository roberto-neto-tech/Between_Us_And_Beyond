import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { montar } from '../ui/testUtil';
import { SlidesFotos } from './SlidesFotos';

const F = (n: number) => ({ uri: `https://x/${n}.jpg` });
const atual = () => within(screen.getByTestId('capa')).getByTestId('foto-imagem').props.source;

describe('SlidesFotos', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('passa para a foto seguinte a cada N segundos e volta à 1.ª no fim', async () => {
    await montar(<SlidesFotos fontes={[F(1), F(2), F(3)]} proporcao={2} segundos={3} />);
    expect(atual()).toEqual(F(1));
    await act(async () => jest.advanceTimersByTime(3000));
    expect(atual()).toEqual(F(2));
    await act(async () => jest.advanceTimersByTime(3000));
    expect(atual()).toEqual(F(3));
    await act(async () => jest.advanceTimersByTime(3000));
    expect(atual()).toEqual(F(1));
  });

  it('em pausa, fica na foto em que está', async () => {
    function ComPausa() {
      const [pausa, setPausa] = useState(false);
      return (
        <>
          <Pressable testID="pausar" onPress={() => setPausa(true)} />
          <SlidesFotos fontes={[F(1), F(2)]} proporcao={2} segundos={3} pausa={pausa} />
        </>
      );
    }
    await montar(<ComPausa />);
    await act(async () => jest.advanceTimersByTime(3000));
    expect(atual()).toEqual(F(2));
    await fireEvent.press(screen.getByTestId('pausar'));
    await act(async () => jest.advanceTimersByTime(9000));
    expect(atual()).toEqual(F(2));
  });

  it('só passam as fotos que já têm URL; com uma só pronta, fica parada e sem pontos', async () => {
    await montar(<SlidesFotos fontes={[F(1), null]} proporcao={2} segundos={3} />);
    await act(async () => jest.advanceTimersByTime(9000));
    expect(atual()).toEqual(F(1));
    expect(screen.queryByTestId('slides-pontos')).toBeNull();
  });
});
