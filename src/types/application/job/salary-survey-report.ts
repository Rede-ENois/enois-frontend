import type { SalarySurveyReportRow } from "./salary-survey-report-row";

export type SalarySurveyReport = {
  year: number;
  month: number;
  responses: number;
  rows: SalarySurveyReportRow[];
};
