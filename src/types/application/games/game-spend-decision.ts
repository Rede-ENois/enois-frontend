/**
 * A decisão da página sobre um pedido de gasto do jogo, guardada para responder ao jogo mesmo depois
 * de o diálogo fechar: o `spendResult` do `GamePlayer` leva a resposta ao quadro, uma vez por pedido.
 * A `reason` fica aqui, mas o contrato do quadro só recebe `requestId` e `status`.
 */
export type GameSpendDecision = {
  requestId: string;
  status: "PAID" | "DECLINED" | "FAILED";
  /** Por que falhou, quando falhou: sem faísca é diferente de queda do servidor. */
  reason?: "insufficient" | "error";
};
