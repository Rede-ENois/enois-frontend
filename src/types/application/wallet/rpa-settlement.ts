/** O que o cálculo de um ciclo do RPA pagou e recusou (POST .../calcular). */
export type RpaSettlement = {
  ciclo: string;
  calculado: boolean;
  pago: number;
  recusado: number;
  distribuidoMf: number;
};
