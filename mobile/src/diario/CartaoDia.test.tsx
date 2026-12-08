import { fireEvent, screen, within } from '@testing-library/react-native';
import type { DiaDiario } from '../api';
import { TEMAS } from '../tema';
import { estilo, montar } from '../ui/testUtil';
import { CartaoDia, LINHAS_FICTICIAS } from './CartaoDia';

const HOJE = '2026-12-08';
const base: DiaDiario = { dia: HOJE, meuTexto: null, parEscreveu: false, parTexto: null, parApagado: false };
const eu = { nome: 'Roberto' };
const par = { nome: 'Marina' };

function cartao(dia: Partial<DiaDiario>, extra: Partial<Parameters<typeof CartaoDia>[0]> = {}) {
  return <CartaoDia dia={{ ...base, ...dia }} hoje={HOJE} eu={eu} par={par} fechado={false} aoEscrever={() => {}} {...extra} />;
}

describe('CartaoDia', () => {
  it('par escreveu e eu não: rótulo e bloco desfocado só com as linhas fictícias fixas', async () => {
    await montar(cartao({ parEscreveu: true, parTexto: null }));
    expect(await screen.findByText('Já escreveu. Escreve a tua para ver.')).toBeTruthy();
    const bloco = screen.getByTestId('bloco-desfocado', { includeHiddenElements: true });
    // Nenhum texto dentro do bloco: só as linhas fictícias (uma por entrada de LINHAS_FICTICIAS).
    expect(within(bloco).queryAllByText(/./, { includeHiddenElements: true })).toHaveLength(0);
    expect(within(bloco).getAllByTestId(/^linha-ficticia-/, { includeHiddenElements: true })).toHaveLength(LINHAS_FICTICIAS.length);
    expect(screen.getByText('Às cegas')).toBeTruthy();
  });

  it('o bloco desfocado fica fora da acessibilidade', async () => {
    await montar(cartao({ parEscreveu: true, parTexto: null }));
    expect(screen.queryByTestId('bloco-desfocado')).toBeNull();
    expect(screen.getByTestId('bloco-desfocado', { includeHiddenElements: true })).toBeTruthy();
  });

  it('com o texto do par: aparece o texto e "Revelado"', async () => {
    await montar(cartao({ meuTexto: 'o abraço à porta', parEscreveu: true, parTexto: 'gosto do teu riso' }));
    expect(await screen.findByText('gosto do teu riso')).toBeTruthy();
    expect(screen.getByText('o abraço à porta')).toBeTruthy();
    expect(screen.getByText('Revelado')).toBeTruthy();
    expect(screen.queryByTestId('bloco-desfocado', { includeHiddenElements: true })).toBeNull();
  });

  it('par apagou: "Apagado"', async () => {
    await montar(cartao({ dia: '2026-12-06', meuTexto: 'x', parApagado: true }));
    expect(await screen.findByText('Apagado')).toBeTruthy();
  });

  it('par ainda não escreveu', async () => {
    await montar(cartao({ meuTexto: 'x' }));
    expect(await screen.findByText('Ainda não escreveu')).toBeTruthy();
  });

  it('hoje sem texto: "Escrever" chama aoEscrever com o dia; com texto: "Editar"', async () => {
    const aoEscrever = jest.fn();
    const r = await montar(cartao({}, { aoEscrever }));
    await fireEvent.press(screen.getByRole('button', { name: /^Escrever/ }));
    expect(aoEscrever).toHaveBeenCalledWith(HOJE);
    await r.unmount();
    await montar(cartao({ meuTexto: 'x' }));
    expect(await screen.findByRole('button', { name: 'Editar: Hoje · 8 dez' })).toBeTruthy();
  });

  it('dia de há 8 dias não mostra "Escrever"', async () => {
    await montar(cartao({ dia: '2026-11-30', parEscreveu: true }));
    await screen.findByText('30 nov');
    expect(screen.queryByRole('button', { name: /^Escrever/ })).toBeNull();
    expect(screen.queryByText('Já escreveu. Escreve a tua para ver.')).toBeNull();
  });

  it('dia de há 7 dias ainda mostra "Escrever"', async () => {
    await montar(cartao({ dia: '2026-12-01' }));
    expect(await screen.findByRole('button', { name: /^Escrever/ })).toBeTruthy();
  });

  it('espaço fechado: sem "Escrever"', async () => {
    await montar(cartao({}, { fechado: true }));
    await screen.findByText('Hoje · 8 dez');
    expect(screen.queryByRole('button', { name: /^Escrever/ })).toBeNull();
  });

  it('datas: "Hoje · 8 dez", "Ontem · 7 dez" e "6 dez"', async () => {
    let r = await montar(cartao({}));
    expect(await screen.findByText('Hoje · 8 dez')).toBeTruthy();
    await r.unmount();
    r = await montar(cartao({ dia: '2026-12-07' }));
    expect(await screen.findByText('Ontem · 7 dez')).toBeTruthy();
    await r.unmount();
    await montar(cartao({ dia: '2026-12-06' }));
    expect(await screen.findByText('6 dez')).toBeTruthy();
  });

  it('sem par: só a minha metade, sem chip', async () => {
    await montar(cartao({ meuTexto: 'x' }, { par: null }));
    await screen.findByText('x');
    expect(screen.queryByText('Ainda não escreveu')).toBeNull();
    expect(screen.queryByText('Às cegas')).toBeNull();
  });

  it('nomes: "Tu" e o nome do par', async () => {
    await montar(cartao({}));
    expect(await screen.findByText('Tu')).toBeTruthy();
    expect(screen.getByText('Marina')).toBeTruthy();
  });

  it('par apagou: "Apagado" ganha, mesmo com parEscreveu', async () => {
    await montar(cartao({ parEscreveu: true, parApagado: true }));
    expect(await screen.findByText('Apagado')).toBeTruthy();
    expect(screen.queryByTestId('bloco-desfocado', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText('Já escreveu. Escreve a tua para ver.')).toBeNull();
  });

  it('"Às cegas" no destaque enquanto dá para escrever; neutro num dia fechado', async () => {
    const linho = TEMAS.find((x) => x.id === 'linho')!.claro;
    const r = await montar(cartao({ parEscreveu: true }));
    expect(estilo((await screen.findByTestId('chip-dia')).props.style).backgroundColor).toBe(linho.destaqueSuave);
    await r.unmount();
    await montar(cartao({ dia: '2026-11-30', parEscreveu: true }));
    expect(estilo((await screen.findByTestId('chip-dia')).props.style).backgroundColor).toBe(linho.linha);
    expect(screen.getByText('Às cegas')).toBeTruthy();
  });
});
