import type { SupportRequestView } from "./support-request-view";

/** Visão do painel: além do ticket, a issue espelhada no repositório privado do suporte. */
export type SupportAdminView = SupportRequestView & {
  githubIssueNumber: number | null;
  githubIssueUrl: string | null;
  /** Handle da conta que abriu o ticket; null quando a conta foi removida. */
  accountUsername: string | null;
  accountName: string | null;
};
