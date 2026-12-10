import type { RbuCalculo } from "./rbu-calculo";
import type { RbuPolitica } from "./rbu-politica";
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
  /** O valor sai do cofre e da cotação (e não de um número fixo). */
  dinamico?: boolean;
  /** A conta do valor: cofre, base, cotação e o resultado. */
  lastro?: RbuCalculo | null;
  /** Como o valor por dia é chamado (o backend explica em uma frase). */
  comoEChamado?: string;
  /** A revisão em vigor: `dinamico` ou `manual`. */
  politica?: RbuPolitica | null;
};
