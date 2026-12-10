import type { RbuCalculo } from "./rbu-calculo";
import type { RbuCiclo } from "./rbu-ciclo";
import type { RbuConferencia } from "./rbu-conferencia";
import type { RbuPolitica } from "./rbu-politica";

/** O painel da renda básica (GET /admin/carteira/rbu). */
export type RbuDashboard = {
  hoje: string;
  fuso: string;
  politica?: RbuPolitica | null;
  valorDiarioMf: number;
  valorDiarioFaiscas: number;
  /** true = valor calculado do cofre/cotação; false = valor manual do admin em vigor. */
  dinamico?: boolean;
  /** A conta do último cálculo (lastro, base, cotação e o valor). */
  calculo?: RbuCalculo | null;
  cotacaoMicros?: number;
  cofreMf?: number;
  reservaRbuMf?: number;
  elegiveisHoje: number;
  pagamentosHoje: number;
  /** Por que cada conta ficou de fora hoje (ELIGIBLE, ACCOUNT_TOO_NEW, SUSPENDED…). */
  motivosHoje?: Record<string, number>;
  orcamentoMf: number;
  comprometidoMf: number;
  disponivelMf: number;
  distribuidoNoMesMf: number;
  reservaMf: number;
  projecaoMensalMf: number;
  projecaoAnualMf: number;
  ciclosPendentes?: RbuCiclo[];
  ciclosRecentes?: RbuCiclo[];
  falhas: number;
  baseContas: number;
  conferencia?: RbuConferencia | null;
};
