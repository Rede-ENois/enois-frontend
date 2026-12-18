/** Uma linha do relatório: cargo + senioridade ("ALL" = todas), contagem e a faixa em mF. */
export type SalarySurveyReportRow = {
  role: string;
  level: string;
  responses: number;
  minSalaryMf: number;
  medianaMf: number;
  maxSalaryMf: number;
};
