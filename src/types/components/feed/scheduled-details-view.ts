import type { ScheduledIssue } from "@/types/components/feed/scheduled-issue";

/** O agendado como a tela desenha: o resumo da linha e do detalhe. */
export type ScheduledDetailsView = {
  key: string;
  scheduledAt: string;
  topic: string;
  mediaCount: number | null;
  attempts: number;
  issues: ScheduledIssue[];
  pageHtml: string | null;
  pageHtmlLabel: string;
  pageCssLabel: string;
  preview: string;
  pollOptions: string[];
};
