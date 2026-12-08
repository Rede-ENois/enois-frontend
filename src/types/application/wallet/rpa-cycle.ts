/** Um ciclo do RPA (GET /admin/carteira/rpa): orçamento, distribuído e sobra. */
export type RpaCycle = {
  ciclo: string;
  estado: string;
  orcamentoMf: number;
  reservadoMf: number;
  distribuidoMf: number;
  redistribuidoMf: number;
  abertoEm: string;
  fechadoEm: string | null;
  fechadoPor: string | null;
};
