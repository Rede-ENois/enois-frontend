import type { EdrawPaintPixelInput } from "./edraw-paint-pixel-input";

/** Lote de pintura na fila do Édraw: id idempotente da requisição e pixels escolhidos. */
export type EdrawPaintBatch = {
  requestId: string;
  pixels: EdrawPaintPixelInput[];
};
