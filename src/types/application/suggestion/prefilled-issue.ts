import type { SuggestionAdminView } from "./suggestion-admin-view";

/** Resposta de `approve-prefilled`: a sugestão já revisada e o link do formulário já preenchido. */
export type PrefilledIssue = {
  suggestion: SuggestionAdminView;
  issueUrl: string;
};
