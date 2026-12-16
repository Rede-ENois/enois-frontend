/**
 * A decisão da página sobre um pedido de gasto do jogo, guardada para responder ao jogo mesmo
 * depois de o diálogo fechar (o `spendResult` do `GamePlayer` é quem leva a resposta para dentro
 * do quadro, uma vez por `requestId`).
 */
export type GameSpendDecision = {
  requestId: string;
  status: "PAID" | "DECLINED" | "FAILED";
  /** Por que falhou, quando falhou: sem faísca é diferente de queda do servidor. */
  reason?: "insufficient" | "error";
};
