export type MediaItem = {
  type: "image" | "video" | "audio";
  /** Identidade do anexo no envio: a pílula do compositor lê o estado daquele arquivo por ela. */
  attachment?: string;
  file: File;
  preview: string;
  mediaId?: string;
  moderationStatus?: "checking" | "allowed" | "prohibited" | "blocked" | "error";
  moderationError?: string;
};
