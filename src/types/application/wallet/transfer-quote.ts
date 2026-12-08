/**
 * A taxa de um envio ANTES de confirmar (GET /carteira/transferencias/taxa): o remetente paga a
 * taxa, o destinatário recebe o valor cheio. `motivo` diz por que está isenta.
 */
export type TransferQuote = {
  valor: number;
  taxa: number;
  totalDebitado: number;
  valorRecebido: number;
  isenta: boolean;
  motivo: string;
  franquiaUsada: number;
  franquiaRestante: number;
  taxaBps: number;
  revisaoPolitica: number;
  /** Acima deste valor o envio não é gorjeta: a tela decide o pedido com a política do servidor. */
  gorjetaMax: number;
};
