import { screen } from '@testing-library/react-native';
import { Icone, NOMES_ICONES } from './Icone';
import { montar } from './testUtil';

describe('Icone', () => {
  it('tem os 25 nomes pedidos', () => {
    expect([...NOMES_ICONES].sort()).toEqual(
      ['mais', 'seta', 'voltar', 'fechar', 'coracao', 'diario', 'momentos', 'nos', 'foto', 'cadeado', 'definicoes', 'partilhar', 'lixo', 'editar', 'visto', 'sino', 'procurar', 'local', 'calendario', 'pergunta', 'bandeira', 'envelope', 'ampulheta', 'pausa', 'play'].sort(),
    );
  });

  it.each(NOMES_ICONES)('%s: viewBox 24, traço 2, cantos redondos, tamanho 22 por defeito', async (nome) => {
    await montar(<Icone nome={nome} testID="i" />);
    const svg = await screen.findByTestId('i', { includeHiddenElements: true });
    expect(svg.props).toMatchObject({ vbWidth: 24, vbHeight: 24, minX: 0, minY: 0 });
    expect(svg.props).toMatchObject({ width: 22, height: 22 });
    const json = JSON.stringify(screen.toJSON());
    expect(json).toContain('"strokeWidth":2');
    expect(json).toContain('"strokeLinecap":1');
    expect(json).toContain('"strokeLinejoin":1');
  });

  it('aceita tamanho e cor', async () => {
    await montar(<Icone nome="mais" tamanho={18} cor="#123456" testID="i" />);
    const svg = await screen.findByTestId('i', { includeHiddenElements: true });
    expect(svg.props).toMatchObject({ width: 18, height: 18 });
  });

  it('é decorativo (escondido dos leitores de ecrã)', async () => {
    await montar(<Icone nome="mais" testID="i" />);
    const svg = await screen.findByTestId('i', { includeHiddenElements: true });
    expect(svg.props.accessibilityElementsHidden ?? svg.props['aria-hidden']).toBe(true);
  });
});
