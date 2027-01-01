import type { EdrawPaintBatch } from "./edraw-paint-batch";
import type { EdrawPaintQueueStatus } from "./edraw-paint-queue-status";

/** Foto da fila de pintura: lotes ainda não confirmados pelo servidor e estado do envio. */
export type EdrawPaintQueueState = {
  pending: EdrawPaintBatch[];
  status: EdrawPaintQueueStatus;
};
