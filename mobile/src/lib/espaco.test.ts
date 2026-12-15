import { corIcone, diasJuntosDesde, espacoMaisRecente, EMOJIS_ESPACO, HEX_ICONE, nomeDoEspaco, nomeEspacoValido } from './espaco';

describe('espaço', () => {
  it('nomeDoEspaco', () => {
    expect(nomeDoEspaco(null)).toBe('Between Us and Beyond');
    expect(nomeDoEspaco({ nome: 'Lado a Lado' })).toBe('Lado a Lado');
  });
  it('nomeEspacoValido: 1 a 30 depois de aparar', () => {
    expect(nomeEspacoValido('  Nós  ')).toBe('Nós');
    expect(nomeEspacoValido('   ')).toBeNull();
    expect(nomeEspacoValido('a'.repeat(30))).toBe('a'.repeat(30));
    expect(nomeEspacoValido('a'.repeat(31))).toBeNull();
  });
  it('20 emojis e 8 cores; cor desconhecida → âmbar', () => {
    expect(EMOJIS_ESPACO).toHaveLength(20);
    expect(Object.keys(HEX_ICONE)).toHaveLength(8);
    expect(corIcone(null)).toBe(HEX_ICONE.ambar);
    expect(corIcone('roxo')).toBe(HEX_ICONE.ambar);
    expect(corIcone('azul')).toBe(HEX_ICONE.azul);
  });
  it('diasJuntosDesde', () => {
    expect(diasJuntosDesde('2025-11-13', '2026-12-08')).toBe(390);
    expect(diasJuntosDesde('2026-12-09', '2026-12-08')).toBe(0);
  });
  it('espacoMaisRecente escolhe o criado mais recentemente, seja qual for a ordem', () => {
    const a = { id: 'a', criadoEm: '2024-01-01T00:00:00Z' };
    const b = { id: 'b', criadoEm: '2025-06-01T00:00:00Z' };
    const c: { id: string; criadoEm?: string } = { id: 'c' };
    expect(espacoMaisRecente([a, c, b])?.id).toBe('b');
    expect(espacoMaisRecente([c, a])?.id).toBe('a');
    expect(espacoMaisRecente([])).toBeNull();
  });
});
