/** Uma linha chave/valor para as telas de economia (a base do cálculo, os motivos, a conferência). */
export type EconomiaLinha = {
  key: string;
  label: string;
  value: string;
  /** Valor que pede atenção (divergência, falta de lastro). */
  alert?: boolean;
};
