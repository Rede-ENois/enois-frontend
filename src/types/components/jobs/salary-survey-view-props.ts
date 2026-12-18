import type { SalarySurveyInput } from "@/types/application/job/salary-survey-input";
import type { SalarySurveyReport } from "@/types/application/job/salary-survey-report";
import type { SalarySurveyState } from "@/types/application/job/salary-survey-state";

/** O que a view da régua desenha: a própria resposta, o relatório e os comandos. */
export type SalarySurveyViewProps = {
  authenticated: boolean;
  mine: SalarySurveyState | null;
  report: SalarySurveyReport | null;
  reportLoading: boolean;
  form: SalarySurveyInput;
  saving: boolean;
  onFormChange: (patch: Partial<SalarySurveyInput>) => void;
  onSubmit: () => void;
  today: string;
};
