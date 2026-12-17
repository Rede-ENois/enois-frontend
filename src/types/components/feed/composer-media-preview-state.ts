import type { MediaItem } from "@/types/routes/feed/media-item";

/** O que a prévia do anexo precisa saber do próprio anexo, além do arquivo. */
export type ComposerMediaPreviewState = Pick<
  MediaItem,
  "preview" | "moderationStatus" | "moderationError"
>;
