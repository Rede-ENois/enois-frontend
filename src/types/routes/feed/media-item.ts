import type { UploadPipelineState } from "@rede-enois/design-system-editor/patterns";

export type MediaItem = {
  type: "image" | "video" | "audio";
  /** Identidade do anexo no envio: a pílula do compositor lê o estado daquele arquivo por ela. */
  attachment?: string;
  file: File;
  preview: string;
  mediaId?: string;
  /** Estado explícito da pipeline de upload/edição/moderação. */
  pipelineState?: UploadPipelineState;
  moderationStatus?: "checking" | "allowed" | "prohibited" | "blocked" | "error";
  moderationError?: string;
};
