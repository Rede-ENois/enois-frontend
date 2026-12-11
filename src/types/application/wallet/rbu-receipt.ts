/** Um crédito diário da renda básica (GET /carteira/rbu). */
export type RbuReceipt = {
  dia: string;
  valorMf: number;
  valorFaiscas: number;
  politica: string | null;
  ref: string;
};
