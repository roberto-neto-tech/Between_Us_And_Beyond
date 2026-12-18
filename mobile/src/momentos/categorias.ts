// Sugestões de categoria: primeiro as que o casal já usou (as mais usadas à frente; em empate,
// a mais recente), depois as fixas que ainda faltam. Maiúsculas e espaços não contam como diferença.
import type { Momento } from '../api';

/** Máximo de pílulas no editor (com muitas categorias, ficam as mais usadas). */
export const MAX_SUGESTOES = 12;

const chave = (s: string) => s.trim().toLocaleLowerCase('pt-PT');

export function categoriasSugeridas(momentos: Pick<Momento, 'categoria' | 'dia'>[], fixas: readonly string[]): string[] {
  const usadas = new Map<string, { texto: string; n: number; dia: string }>();
  for (const m of momentos) {
    const texto = m.categoria?.trim();
    if (!texto) continue;
    const k = chave(texto);
    const atual = usadas.get(k);
    if (!atual) usadas.set(k, { texto, n: 1, dia: m.dia });
    else {
      atual.n += 1;
      // Fica a forma escrita no momento mais recente.
      if (m.dia > atual.dia) Object.assign(atual, { texto, dia: m.dia });
    }
  }
  const ordenadas = [...usadas.values()].sort((a, b) => b.n - a.n || b.dia.localeCompare(a.dia)).map((u) => u.texto);
  const resto = fixas.filter((f) => !usadas.has(chave(f)));
  return [...ordenadas, ...resto].slice(0, MAX_SUGESTOES);
}
