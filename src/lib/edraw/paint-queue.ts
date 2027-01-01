import type { EdrawChunk } from "@/types/application/edraw/edraw-chunk";
import type { EdrawPaintBatch } from "@/types/application/edraw/edraw-paint-batch";
import type { EdrawPaintPixelInput } from "@/types/application/edraw/edraw-paint-pixel-input";
import type { EdrawPaintQueueOptions } from "@/types/application/edraw/edraw-paint-queue-options";
import type { EdrawPaintQueueState } from "@/types/application/edraw/edraw-paint-queue-state";
import type { EdrawPixel } from "@/types/application/edraw/edraw-pixel";

import { ApiError } from "@/lib/api-client";

export const EDRAW_PAINT_MAX_RETRIES = 3;
export const EDRAW_PAINT_MAX_QUEUE = 16;

/** Falhas de rede, timeout, 429 e 5xx valem nova tentativa; 4xx de contrato não. */
export function isRetryableEdrawPaintError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status === 408 || error.status === 429 || error.status >= 500;
  }
  if (error instanceof DOMException && error.name === "AbortError") return false;
  if (error instanceof TypeError) return true;
  return error instanceof Error && error.name === "NetworkError";
}

/** Espera crescente entre tentativas (300 ms, 600 ms, 1.200 ms, 2.400 ms), respeitando Retry-After. */
export function edrawPaintRetryDelay(attempt: number, error?: unknown): number {
  const base = Math.min(4_000, 300 * 2 ** Math.max(0, attempt - 1));
  if (error instanceof ApiError && error.retryAfter && error.retryAfter > 0) {
    return Math.min(8_000, Math.max(base, error.retryAfter * 1_000));
  }
  return base;
}

/** Aplica pixels confirmados aos chunks locais preservando os demais pixels da célula. */
export function applyEdrawPixelsToChunks(
  chunks: Record<string, EdrawChunk>,
  chunkSize: number,
  pixels: EdrawPixel[],
): Record<string, EdrawChunk> {
  const next = { ...chunks };
  for (const painted of pixels) {
    const cx = Math.floor(painted.x / chunkSize);
    const cy = Math.floor(painted.y / chunkSize);
    const key = `${cx},${cy}`;
    const existing = next[key] ?? { cx, cy, size: chunkSize, pixels: [] };
    const others = existing.pixels.filter((p) => !(p.x === painted.x && p.y === painted.y));
    next[key] = { ...existing, pixels: [...others, painted] };
  }
  return next;
}

/** Pixels pendentes em ordem, com a última cor escolhida vencendo para cada coordenada. */
export function pendingEdrawPixels(batches: EdrawPaintBatch[]): EdrawPaintPixelInput[] {
  const latest = new Map<string, EdrawPaintPixelInput>();
  for (const batch of batches) {
    for (const pixel of batch.pixels) {
      latest.set(`${pixel.x},${pixel.y}`, pixel);
    }
  }
  return [...latest.values()];
}

function defaultWait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Fila sequencial de pintura: mantém os lotes otimistas até o servidor confirmar, tenta de novo
 * falhas transitórias com backoff e entrega cada resultado/erro definitivo ao chamador.
 */
export class EdrawPaintQueue {
  private batches: EdrawPaintBatch[] = [];
  private status: EdrawPaintQueueState["status"] = "idle";
  private running = false;
  private disposed = false;

  constructor(private readonly options: EdrawPaintQueueOptions) {}

  snapshot(): EdrawPaintQueueState {
    return { pending: [...this.batches], status: this.status };
  }

  pendingPixelCount(): number {
    return this.batches.reduce((total, batch) => total + batch.pixels.length, 0);
  }

  enqueue(pixels: EdrawPaintPixelInput[], requestId: string): boolean {
    if (this.disposed) return false;
    if (this.batches.length >= (this.options.maxQueued ?? EDRAW_PAINT_MAX_QUEUE)) return false;
    this.batches = [...this.batches, { requestId, pixels }];
    this.emit();
    void this.pump();
    return true;
  }

  dispose(): void {
    this.disposed = true;
    this.batches = [];
  }

  private emit(): void {
    if (!this.disposed) this.options.onChange?.(this.snapshot());
  }

  private async pump(): Promise<void> {
    if (this.running) return;
    this.running = true;
    const maxRetries = this.options.maxRetries ?? EDRAW_PAINT_MAX_RETRIES;
    const wait = this.options.wait ?? defaultWait;
    const retryDelay = this.options.retryDelay ?? edrawPaintRetryDelay;
    while (this.batches.length > 0 && !this.disposed) {
      const batch = this.batches[0]!;
      this.status = "sending";
      this.emit();
      let result = null;
      let finalError: unknown = null;
      for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        if (this.disposed) break;
        try {
          if (attempt > 0) {
            this.status = "retrying";
            this.emit();
          }
          result = await this.options.send(batch.requestId, batch.pixels);
          finalError = null;
          break;
        } catch (error) {
          finalError = error;
          if (attempt >= maxRetries || !isRetryableEdrawPaintError(error)) break;
          const delay = retryDelay(attempt + 1, error);
          this.status = "retrying";
          this.emit();
          await wait(delay);
        }
      }
      if (this.disposed) break;
      this.batches = this.batches.slice(1);
      if (result) {
        this.options.onSuccess(batch, result);
      } else {
        this.options.onError(batch, finalError);
      }
      this.emit();
    }
    this.running = false;
    if (!this.disposed) {
      this.status = "idle";
      this.emit();
    }
  }
}
