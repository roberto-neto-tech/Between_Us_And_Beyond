import { fundoAcao } from '../ui/cores';
import { gerarTema } from './gerar';
import { hexValido, mascaraHex, PALETA_TEMA, RASCUNHO_NOVO, temaDoRascunho } from './paleta';

describe('paleta do editor de temas', () => {
  it('12 cores; nenhuma precisa de escurecer nos botões (em nenhuma base nem modo)', () => {
    expect(PALETA_TEMA).toHaveLength(12);
    for (const { hex } of PALETA_TEMA) {
      for (const base of ['quente', 'neutra', 'fria'] as const) {
        const t = gerarTema({ id: 'x', nome: 'x', base, destaque: hex, eu: hex, par: hex });
        expect(fundoAcao(t.claro).cor).toBe(hex);
        expect(fundoAcao(t.escuro).cor).toBe(hex);
      }
    }
  });
  it('mascaraHex e hexValido', () => {
    expect(mascaraHex('e8634f')).toBe('#E8634F');
    expect(mascaraHex('#12')).toBe('#12');
    expect(mascaraHex('zz#1234567')).toBe('#123456');
    expect(hexValido('#E8634F')).toBe(true);
    expect(hexValido('#12')).toBe(false);
  });
  it('temaDoRascunho: precisa de nome (até 20) e de 3 códigos completos', () => {
    expect(temaDoRascunho(RASCUNHO_NOVO, 'p')).toBeNull();
    expect(temaDoRascunho({ ...RASCUNHO_NOVO, nome: ' Mar ' }, 'p')).toMatchObject({ id: 'p', nome: 'Mar' });
    expect(temaDoRascunho({ ...RASCUNHO_NOVO, nome: 'a'.repeat(21) }, 'p')).toBeNull();
    expect(temaDoRascunho({ ...RASCUNHO_NOVO, nome: 'Mar', eu: '#12' }, 'p')).toBeNull();
  });
});
