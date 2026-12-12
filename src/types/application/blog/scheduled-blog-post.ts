/** Post do blog na fila do agendamento: entra no blog e avisa quem segue só na hora marcada. */
export type ScheduledBlogPost = {
  id: string;
  title: string;
  /** "MARKDOWN" ou "HTML", como o post vai ser guardado ao ir ao ar. */
  bodyFormat: string;
  /** Instante ISO 8601 (a data e a hora que o autor marcou). */
  scheduledAt: string;
  /** O motivo da recusa na hora marcada, quando o agendado não pôde ser publicado. */
  lastError: string | null;
  attempts: number;
};
