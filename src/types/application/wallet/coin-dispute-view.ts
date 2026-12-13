/** A contestação na fila (GET /admin/carteira/disputas). */
export type CoinDisputeView = {
  id: string;
  entryRef: string;
  amount: number;
  reason: string;
  /** O que quem contestou escreveu. */
  description?: string | null;
  state: "OPEN" | "INVESTIGATING" | "UPHELD" | "REJECTED";
  createdAt: string;
  reviewNote?: string;
  /** Quem deixou em investigação (id da conta), quando houver. */
  investigatingBy?: string;
  investigatingSince?: string;
};
