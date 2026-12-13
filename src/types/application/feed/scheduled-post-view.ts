/**
 * Um post AGENDADO: ainda não existe no feed — fica na fila até a hora marcada, quando o
 * backend publica pelo mesmo caminho do composer. `lastError` aparece quando a publicação
 * foi recusada (conta restrita, comunidade inexistente…) e o autor decide o que fazer.
 */
export type ScheduledPostView = {
  id: string;
  type: string;
  content?: string | null;
  pageHtml?: string | null;
  articleBody?: string | null;
  /** "MARKDOWN" ou "HTML": o formato do corpo (o post do blog agenda com ele). */
  bodyFormat?: string | null;
  topic?: string | null;
  pollOptions?: string[] | null;
  mediaCount?: number;
  communityId?: string | null;
  scheduledAt: string;
  createdAt: string;
  lastError?: string | null;
  attempts: number;
};
