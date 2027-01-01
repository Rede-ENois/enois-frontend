import type { EdrawPaintBatch } from "./edraw-paint-batch";
import type { EdrawPaintPixelInput } from "./edraw-paint-pixel-input";
import type { EdrawPaintQueueState } from "./edraw-paint-queue-state";
import type { EdrawPaintResult } from "./edraw-paint-result";

/** Opções da fila de pintura do Édraw (envio, retry e avisos injetáveis para teste). */
export type EdrawPaintQueueOptions = {
  send: (requestId: string, pixels: EdrawPaintPixelInput[]) => Promise<EdrawPaintResult>;
  onSuccess: (batch: EdrawPaintBatch, result: EdrawPaintResult) => void;
  onError: (batch: EdrawPaintBatch, error: unknown) => void;
  onChange?: (state: EdrawPaintQueueState) => void;
  wait?: (ms: number) => Promise<void>;
  retryDelay?: (attempt: number, error: unknown) => number;
  maxRetries?: number;
  maxQueued?: number;
};
