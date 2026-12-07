/** O resultado de um envio, com a taxa que o servidor aplicou (POST /carteira/transferencias). */
export type TransferResult = {
  status: string;
  amount: number;
  toUsername: string;
  refId: string | null;
  taxa: number;
  totalDebitado: number;
  valorRecebido: number;
  isenta: boolean;
  motivo: string;
};
