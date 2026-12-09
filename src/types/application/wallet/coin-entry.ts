/** O que a leitura dos recebimentos precisa de um lançamento do extrato. */
export type CoinEntry = {
  kind: string;
  refId: string | null;
  message: string | null;
  amount: number;
  createdAt: string;
};
