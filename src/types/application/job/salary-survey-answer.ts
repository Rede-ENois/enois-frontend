/** A resposta da pessoa na régua de cargos e salários: a de hoje, não um histórico. */
export type SalarySurveyAnswer = {
  role: string;
  level: string;
  salaryMf: number;
  referenceAt: string;
  updatedAt: string;
};
