// Decide o que fazer a um aviso depois de tentar enviar os seus tokens.
export const MAX_TENTATIVAS = 5;

export type Resultado = { ok: true } | { ok: false; erro: string };
export type Decisao =
  | { acao: "marcarEnviado" }
  | { acao: "incrementar" }
  | { acao: "desistir"; erro: string };

// `resultados`: um por token; `falhaPedido`: o pedido ao Expo falhou por inteiro (sem bilhetes).
export function decidir(
  tentativas: number,
  resultados: Resultado[],
  falhaPedido: string | null = null,
): Decisao {
  if (!falhaPedido && resultados.some((r) => r.ok)) return { acao: "marcarEnviado" };
  let erro = falhaPedido ?? "desconhecido";
  for (const r of resultados) if (!r.ok) erro = r.erro;
  return tentativas + 1 >= MAX_TENTATIVAS ? { acao: "desistir", erro } : { acao: "incrementar" };
}
