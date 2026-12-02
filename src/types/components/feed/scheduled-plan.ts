/** O que o compositor manda ao agendar — a prévia confere exatamente isso antes do envio. */
export type ScheduledPlan = {
  type: string;
  draft: string;
  pageHtml: string;
  articleBody: string;
  topic: string;
  pollOptions: string[];
  mediaCount: number;
};
