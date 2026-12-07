import type { RpaCriterion } from "./rpa-criterion";
import type { RpaTitle } from "./rpa-title";

/** Os títulos do RPA da pessoa, pagos ou recusados (GET /carteira/rpa). */
export type RpaView = {
  moeda: string;
  criterios: RpaCriterion[];
  totalPagoMf: number;
  titulos: RpaTitle[];
  proximoCiclo: string;
  fuso: string;
};
