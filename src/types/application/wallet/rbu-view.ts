import type { RbuReceipt } from "./rbu-receipt";

/** A renda básica da pessoa (GET /carteira/rbu). */
export type RbuView = {
  /** Dia de referência (São Paulo), `YYYY-MM-DD`: o crédito de hoje está em `recibos`. */
  hoje: string;
  valorDiarioMf: number;
  valorDiarioFaiscas: number;
  escala: number;
  moeda: string;
  direito: string;
  proximoPagamento: string;
  fuso: string;
  recebidosNoMes: number;
  totalRecebidoMf: number;
  recibos: RbuReceipt[];
};
