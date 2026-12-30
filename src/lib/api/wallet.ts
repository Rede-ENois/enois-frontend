import type { CoinDisputeInvestigation } from "@/types/application/wallet/coin-dispute-investigation";
import type { CoinDisputeView } from "@/types/application/wallet/coin-dispute-view";
import type { CoinPurchaseOptions } from "@/types/application/wallet/coin-purchase-options";
import type { CoinPurchaseOrder } from "@/types/application/wallet/coin-purchase-order";
import type { CoinPurchaseSupportTicket } from "@/types/application/wallet/coin-purchase-support-ticket";
import type { CoinQuote } from "@/types/application/wallet/coin-quote";
import type { Wallet } from "@/types/application/wallet/wallet";

import { api } from "../api-client";

export const walletApi = {
  wallet: () => api.get<Wallet>("/carteira"),
  cotacao: (historico = 90) => api.get<CoinQuote>(`/coin/cotacao?historico=${historico}`),
  /** Opções de compra de faíscas com Pix (R$ 5/10/25/50/100) já com taxa e impacto. */
  purchaseOptions: () => api.get<CoinPurchaseOptions>("/carteira/faiscas/compra/opcoes"),
  /** Gera uma ordem de compra com Pix copia e cola (preço travado na cotação atual). */
  createPurchase: (amountCents: number) =>
    api.post<CoinPurchaseOrder>("/carteira/faiscas/compra", { amountCents }),
  /** Minhas ordens de compra de faíscas, mais recentes primeiro. */
  purchaseOrders: () => api.get<CoinPurchaseOrder[]>("/carteira/faiscas/compras"),
  /** Abre chamado de suporte com comprovante Pix para liberação manual. */
  openPurchaseSupport: (id: string, proof: string, imageUrl?: string | null) =>
    api.post<CoinPurchaseSupportTicket>(
      `/carteira/faiscas/compras/${encodeURIComponent(id)}/suporte`,
      { proof, imageUrl: imageUrl ?? null },
    ),
  /** A vítima contesta uma transferência (golpe) — vai para a fila de moderação. */
  contestar: (refId: string, reason: string, description: string) =>
    api.post<{ id: string; state: string }>(`/carteira/transacoes/${refId}/contestar`, {
      reason,
      description,
    }),
  /** A fila das contestações (admin). */
  disputasPendentes: (limit = 30) =>
    api.get<CoinDisputeView[]>(`/admin/carteira/disputas?limit=${limit}`),
  /** A investigação de UMA contestação (admin, só leitura): os fatos para decidir. */
  investigarDisputa: (id: string) =>
    api.get<CoinDisputeInvestigation>(`/admin/carteira/disputas/${id}`),
  /** "Deixar em investigação": não decide, não move saldo, continua na fila. */
  deixarEmInvestigacao: (id: string) =>
    api.post<{ id: string; state: string }>(`/admin/carteira/disputas/${id}/investigar`),
  /** Contestação VERDADEIRA: reverte a transferência e restringe o golpista. A nota é obrigatória. */
  deferirDisputa: (id: string, note: string) =>
    api.post<{ id: string; state: string }>(`/admin/carteira/disputas/${id}/deferir`, { note }),
  /** Contestação FALSA: quem contestou é restringido. A nota é obrigatória. */
  rejeitarDisputa: (id: string, note: string) =>
    api.post<{ id: string; state: string }>(`/admin/carteira/disputas/${id}/rejeitar`, { note }),
  /**
   * Envia faísca. Resposta com a taxa aplicada, o total debitado e o que quem recebe ganhou;
   * backend antigo devolve só status/valor — a tela trata os campos ausentes como zero.
   */
  transfer: (toUsername: string, amount: number, message?: string, tip?: boolean) =>
    api.post<{
      status: string;
      amount: number;
      toUsername: string;
      taxa?: number;
      totalDebitado?: number;
      valorRecebido?: number;
      isenta?: boolean;
    }>("/carteira/transferencias", {
      toUsername,
      amount,
      message: message ?? null,
      tip: tip ?? null,
    }),
};
