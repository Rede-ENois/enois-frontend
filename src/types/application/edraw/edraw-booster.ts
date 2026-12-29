export type EdrawBooster = {
  id: string;
  status: string;
  amountCents: number;
  pixelAmount: number;
  method: "PIX" | "SPARKS" | string;
  sparkCostMf: number | null;
  txid: string;
  pixCopyAndPaste: string;
  paymentExpiresAt: string;
  paidAt: string | null;
  e2eId: string | null;
  approvedAt: string | null;
  approvedBy: string | null;
  supportTicketId: string | null;
  createdAt: string;
};
