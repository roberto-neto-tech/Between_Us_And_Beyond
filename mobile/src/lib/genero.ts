export type Tratamento = 'ele' | 'ela' | 'neutro';

/** "no Roberto" | "na Marina" | "em Alex" */
export function em(nome: string, t: Tratamento): string {
  if (t === 'ele') return `no ${nome}`;
  if (t === 'ela') return `na ${nome}`;
  return `em ${nome}`;
}

export function perguntaDiario(nome: string, t: Tratamento): string {
  return `O que amaste hoje ${em(nome, t)}?`;
}

/** "o Roberto" | "a Marina" | "Alex" */
export function oA(nome: string, t: Tratamento): string {
  if (t === 'ele') return `o ${nome}`;
  if (t === 'ela') return `a ${nome}`;
  return nome;
}
