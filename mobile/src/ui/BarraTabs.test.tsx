import { fireEvent, screen } from '@testing-library/react-native';
import { processColor } from 'react-native';
import { TEMAS } from '../tema';
import { BarraTabs, type ItemTab } from './BarraTabs';
import { estilo, montar } from './testUtil';

const ITENS: ItemTab[] = [
  { chave: 'diario', icone: 'diario', rotulo: 'Diário' },
  { chave: 'momentos', icone: 'momentos', rotulo: 'Momentos' },
  { chave: 'nos', icone: 'coracao', rotulo: 'Nós' },
];
const linho = TEMAS.find((t) => t.id === 'linho')!;

describe('BarraTabs', () => {
  it('cada separador tem papel "tab", rótulo e estado selecionado', async () => {
    await montar(<BarraTabs itens={ITENS} ativo="momentos" aoEscolher={() => {}} testID="barra-tabs" />);
    const tabs = await screen.findAllByRole('tab');
    expect(tabs).toHaveLength(3);
    expect(tabs.map((t) => t.props.accessibilityLabel)).toEqual(['Diário', 'Momentos', 'Nós']);
    expect(tabs.map((t) => t.props.accessibilityState?.selected)).toEqual([false, true, false]);
    expect(screen.getByTestId('barra-tabs').props.accessibilityRole).toBe('tablist');
  });

  it('tocar num separador chama aoEscolher com a chave', async () => {
    const f = jest.fn();
    await montar(<BarraTabs itens={ITENS} ativo="diario" aoEscolher={f} />);
    fireEvent.press(await screen.findByRole('tab', { name: 'Nós' }));
    expect(f).toHaveBeenCalledWith('nos');
  });

  it('barra: fundo barraTabs, linha de cima de 1 com a cor linha, margem de baixo = área segura (34)', async () => {
    await montar(<BarraTabs itens={ITENS} ativo="diario" aoEscolher={() => {}} testID="barra" />);
    const s = estilo((await screen.findByTestId('barra')).props.style);
    expect(s).toMatchObject({
      backgroundColor: linho.claro.barraTabs,
      borderTopWidth: 1,
      borderTopColor: linho.claro.linha,
      paddingBottom: 34,
      flexDirection: 'row',
    });
  });

  it('sem área segura, a margem de baixo é 16 (72 no total, como nas maquetas)', async () => {
    const { SafeAreaProvider } = jest.requireActual('react-native-safe-area-context');
    const sem = { frame: { x: 0, y: 0, width: 375, height: 812 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
    await montar(
      <SafeAreaProvider initialMetrics={sem}>
        <BarraTabs itens={ITENS} ativo="diario" aoEscolher={() => {}} testID="barra" />
      </SafeAreaProvider>,
    );
    const s = estilo((await screen.findByTestId('barra')).props.style);
    expect(s.paddingBottom).toBe(16);
    const tab = estilo((await screen.findByRole('tab', { name: 'Diário' })).props.style);
    expect(Number(s.borderTopWidth) + Number(tab.height) + Number(s.paddingBottom)).toBe(72);
  });

  it('3 colunas iguais, 55 de altura (como nas maquetas) (alvo de toque ≥ 44), conteúdo centrado por flex', async () => {
    await montar(<BarraTabs itens={ITENS} ativo="diario" aoEscolher={() => {}} />);
    for (const t of await screen.findAllByRole('tab')) {
      const s = estilo(t.props.style);
      expect(s).toMatchObject({ flex: 1, height: 55, alignItems: 'center', justifyContent: 'center', gap: 4 });
      expect(s.padding ?? s.paddingTop ?? s.paddingBottom).toBeUndefined();
    }
  });

  it('ícone 22 numa caixa ic- centrada; ativo destaqueTexto, os outros suave (sem pílula)', async () => {
    await montar(<BarraTabs itens={ITENS} ativo="diario" aoEscolher={() => {}} />);
    const ativo = await screen.findByTestId('ic-tab-diario-svg', { includeHiddenElements: true });
    const outro = await screen.findByTestId('ic-tab-nos-svg', { includeHiddenElements: true });
    expect(ativo.props).toMatchObject({ width: 22, height: 22 });
    const traco = (el: { children: unknown[] }) => JSON.stringify(el.children[0]).match(/"stroke":\{"type":0,"payload":(\d+)\}/)?.[1];
    expect(Number(traco(ativo))).toBe(processColor(linho.claro.destaqueTexto));
    expect(Number(traco(outro))).toBe(processColor(linho.claro.suave));
    const caixa = estilo(screen.getByTestId('ic-tab-diario').props.style);
    expect(caixa).toMatchObject({ width: 22, height: 22, alignItems: 'center', justifyContent: 'center' });
    expect(caixa.backgroundColor).toBeUndefined();
  });

  it('rótulo 10/700 numa linha, ativo destaqueTexto e os outros suave', async () => {
    await montar(<BarraTabs itens={ITENS} ativo="nos" aoEscolher={() => {}} />);
    const nos = estilo(screen.getByText('Nós').props.style);
    const diario = estilo(screen.getByText('Diário').props.style);
    expect(nos).toMatchObject({ fontSize: 10, fontWeight: '700', color: linho.claro.destaqueTexto });
    expect(diario).toMatchObject({ fontSize: 10, color: linho.claro.suave });
  });

  it('no escuro usa as cores do escuro', async () => {
    await montar(<BarraTabs itens={ITENS} ativo="diario" aoEscolher={() => {}} testID="barra" />, 'linho', 'escuro');
    const s = estilo((await screen.findByTestId('barra')).props.style);
    expect(s).toMatchObject({ backgroundColor: linho.escuro.barraTabs, borderTopColor: linho.escuro.linha });
    expect(estilo(screen.getByText('Diário').props.style).color).toBe(linho.escuro.destaqueTexto);
  });
});
