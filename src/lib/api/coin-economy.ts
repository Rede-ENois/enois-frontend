import type { RbuDashboard } from "@/types/application/wallet/rbu-dashboard";
import type { RbuView } from "@/types/application/wallet/rbu-view";
import type { RpaCriterion } from "@/types/application/wallet/rpa-criterion";
import type { RpaCycle } from "@/types/application/wallet/rpa-cycle";
import type { RpaDashboard } from "@/types/application/wallet/rpa-dashboard";
import type { RpaView } from "@/types/application/wallet/rpa-view";
import type { TransferQuote } from "@/types/application/wallet/transfer-quote";
import type { TransferResult } from "@/types/application/wallet/transfer-result";

import { api } from "../api-client";

/**
 * A economia em faíscas, além do extrato: a renda básica diária (RBU), os títulos de
 * contribuição (RPA) e a taxa de um envio antes de confirmar.
 */
export const coinEconomyApi = {
  /** O crédito diário da pessoa e as parcelas recebidas. */
  rbu: () => api.get<RbuView>("/carteira/rbu"),
  criterios: () => api.get<RpaCriterion[]>("/carteira/rpa/criterios"),
  /** Os títulos da pessoa (pagos ou recusados), com o motivo de cada decisão. */
  rpa: () => api.get<RpaView>("/carteira/rpa"),
  /** Valor, taxa, total que sai e o que quem recebe ganha, já calculados pelo servidor. */
  quoteTransfer: (valor: number, gorjeta = false) =>
    api.get<TransferQuote>(
      `/carteira/transferencias/taxa?valor=${Math.round(valor)}&gorjeta=${gorjeta}`,
    ),
  /** O mesmo registro do envio, com a taxa que o servidor aplicou. */
  transfer: (toUsername: string, amount: number, message?: string, tip?: boolean) =>
    api.post<TransferResult>("/carteira/transferencias", {
      toUsername,
      amount,
      message: message ?? null,
      tip: tip ?? null,
    }),

  /* ------------------------------------------------------------------ admin */

  rbuDashboard: () => api.get<RbuDashboard>("/admin/carteira/rbu"),
  /** Recalcula o valor do RBU com o cofre e a cotação de agora (uma revisão nova). */
  recalculateRbu: () =>
    api.post<{ valorDiarioMf: number; origem: string; revisao: number }>(
      "/admin/carteira/rbu/recalcular",
      {},
    ),
  /** Confere o RBU do mês com o ledger agora (o mesmo comando do domingo). */
  conferirRbu: () =>
    api.post<{ mes: string; creditos: number; lancamentos: number; coerente: boolean }>(
      "/admin/carteira/rbu/conferir",
      {},
    ),
  rpaDashboard: () => api.get<RpaDashboard>("/admin/carteira/rpa"),
  settleRpaCycle: (ciclo: string) =>
    api.post<{
      ciclo: string;
      calculado: boolean;
      pago: number;
      recusado: number;
      distribuidoMf: number;
    }>(`/admin/carteira/rpa/ciclos/${encodeURIComponent(ciclo)}/calcular`, {}),
  closeRpaCycle: (ciclo: string) =>
    api.post<RpaCycle>(`/admin/carteira/rpa/ciclos/${encodeURIComponent(ciclo)}/fechar`, {}),
};
