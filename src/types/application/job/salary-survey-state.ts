import type { SalarySurveyAnswer } from "./salary-survey-answer";

/** O estado de quem pergunta: a própria resposta (se houver) e quantas já responderam. */
export type SalarySurveyState = {
  answer?: SalarySurveyAnswer | null;
  total: number;
};
