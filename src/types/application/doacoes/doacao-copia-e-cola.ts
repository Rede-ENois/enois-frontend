export type DoacaoCopiaECola = {
  id: string;
  txid: string;
  amountCents: number;
  pixCopyAndPaste: string;
  createdAt: string;
  expiresAt: string;
  /** Chamado de suporte já aberto para esta doação (print do comprovante em análise). */
  supportTicketId?: string | null;
};
