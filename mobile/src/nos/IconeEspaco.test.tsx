import { screen } from '@testing-library/react-native';
import { HEX_ICONE } from '../lib/espaco';
import { estilo, montar } from '../ui/testUtil';
import { IconeEspaco } from './IconeEspaco';

jest.mock('../estado/espaco', () => ({ useEspaco: () => ({ espaco: null }) }));

const base = { iconeEmoji: null, iconeCor: null, iconeFoto: null };

describe('IconeEspaco', () => {
  it('sem nada escolhido: o coração desenhado (caixa ic-)', async () => {
    await montar(<IconeEspaco espaco={base} tamanho={32} />);
    expect(screen.getByTestId('ic-espaco')).toBeTruthy();
  });
  it('emoji sobre a cor, centrado pela caixa (av-)', async () => {
    await montar(<IconeEspaco espaco={{ ...base, iconeEmoji: '🍷', iconeCor: 'lilas' }} tamanho={72} />);
    const caixa = screen.getByTestId('av-espaco');
    expect(estilo(caixa.props.style)).toMatchObject({ width: 72, height: 72, alignItems: 'center', justifyContent: 'center', backgroundColor: HEX_ICONE.lilas });
    expect(screen.getByText('🍷')).toBeTruthy();
  });
  it('emoji sem cor: âmbar', async () => {
    await montar(<IconeEspaco espaco={{ ...base, iconeEmoji: '⛵' }} tamanho={32} />);
    expect(estilo(screen.getByTestId('av-espaco').props.style).backgroundColor).toBe(HEX_ICONE.ambar);
  });
  it('foto com URL: a imagem; sem URL ainda: o emoji', async () => {
    const r = await montar(<IconeEspaco espaco={{ ...base, iconeEmoji: '⛵', iconeFoto: 'e/u/icone-1.jpg' }} tamanho={32} fonte={{ uri: 'https://x/i.jpg' }} />);
    expect(screen.getByTestId('foto-espaco')).toBeTruthy();
    await r.unmount();
    await montar(<IconeEspaco espaco={{ ...base, iconeEmoji: '⛵', iconeFoto: 'e/u/icone-1.jpg' }} tamanho={32} fonte={null} />);
    expect(screen.getByTestId('av-espaco')).toBeTruthy();
  });
});
