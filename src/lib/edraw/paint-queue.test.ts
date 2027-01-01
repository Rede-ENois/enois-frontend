import type { EdrawChunk } from "@/types/application/edraw/edraw-chunk";
import type { EdrawEnergy } from "@/types/application/edraw/edraw-energy";
import type { EdrawPaintBatch } from "@/types/application/edraw/edraw-paint-batch";
import type { EdrawPaintPixelInput } from "@/types/application/edraw/edraw-paint-pixel-input";
import type { EdrawPaintQueueState } from "@/types/application/edraw/edraw-paint-queue-state";
import type { EdrawPaintResult } from "@/types/application/edraw/edraw-paint-result";
import type { EdrawPixel } from "@/types/application/edraw/edraw-pixel";
import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api-client";

import {
  EdrawPaintQueue,
  applyEdrawPixelsToChunks,
  edrawPaintRetryDelay,
  isRetryableEdrawPaintError,
  pendingEdrawPixels,
} from "./paint-queue";

const energy: EdrawEnergy = {
  available: 9,
  boosterPixels: 0,
  max: 50,
  nextRegenAt: null,
};

function pixel(x: number, y: number, colorHex = "#112233"): EdrawPixel {
  return {
    x,
    y,
    colorHex,
    colorRgb: 0x112233,
    userId: null,
    username: null,
    origin: "USER",
    changedAt: null,
  };
}

function resultFor(pixels: EdrawPaintPixelInput[]): EdrawPaintResult {
  return {
    energy,
    pixels: pixels.map((item) => pixel(item.x, item.y, item.colorHex)),
    alreadyApplied: false,
    unlockedAchievements: [],
  };
}

const red: EdrawPaintPixelInput = { x: 1, y: 1, colorHex: "#FF0000" };
const blue: EdrawPaintPixelInput = { x: 2, y: 2, colorHex: "#0000FF" };

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("fila de pintura do Édraw", () => {
  it("classifica falhas transitórias e calcula o backoff", () => {
    expect(isRetryableEdrawPaintError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isRetryableEdrawPaintError(new ApiError(503, "X", "indisponível"))).toBe(true);
    expect(isRetryableEdrawPaintError(new ApiError(429, "X", "calma", "/edraw/paint", 2))).toBe(
      true,
    );
    expect(isRetryableEdrawPaintError(new ApiError(500, "X", "erro"))).toBe(true);
    expect(isRetryableEdrawPaintError(new ApiError(400, "X", "sem energia"))).toBe(false);
    expect(isRetryableEdrawPaintError(new ApiError(401, "X", "entre"))).toBe(false);
    const aborted = new DOMException("cancelado", "AbortError");
    expect(isRetryableEdrawPaintError(aborted)).toBe(false);
    expect(isRetryableEdrawPaintError(new Error("outro"))).toBe(false);

    expect(edrawPaintRetryDelay(1)).toBe(300);
    expect(edrawPaintRetryDelay(2)).toBe(600);
    expect(edrawPaintRetryDelay(3)).toBe(1_200);
    expect(edrawPaintRetryDelay(4)).toBe(2_400);
    expect(edrawPaintRetryDelay(5)).toBe(4_000);
    expect(edrawPaintRetryDelay(1, new ApiError(429, "X", "calma", "/edraw/paint", 2))).toBe(2_000);
    expect(edrawPaintRetryDelay(1, new ApiError(429, "X", "calma", "/edraw/paint", 30))).toBe(
      8_000,
    );
  });

  it("aplica pixels confirmados aos chunks e mantém a última cor pendente", () => {
    const chunks: Record<string, EdrawChunk> = {
      "0,0": { cx: 0, cy: 0, size: 16, pixels: [pixel(1, 1, "#000000"), pixel(3, 3, "#ABCDEF")] },
    };
    const next = applyEdrawPixelsToChunks(chunks, 16, [
      pixel(1, 1, "#FF0000"),
      pixel(20, 2, "#00FF00"),
    ]);
    expect(next["0,0"]!.pixels).toContainEqual(pixel(1, 1, "#FF0000"));
    expect(next["0,0"]!.pixels).toContainEqual(pixel(3, 3, "#ABCDEF"));
    expect(next["1,0"]).toMatchObject({ cx: 1, cy: 0, size: 16 });
    expect(next["1,0"]!.pixels[0]).toMatchObject({ x: 20, y: 2, colorHex: "#00FF00" });
    expect(chunks["1,0"]).toBeUndefined();

    const pending = pendingEdrawPixels([
      { requestId: "a", pixels: [red, blue] },
      { requestId: "b", pixels: [red, { x: 3, y: 3, colorHex: "#00FF00" }] },
    ]);
    expect(pending).toEqual([
      { ...red, colorHex: "#FF0000" },
      blue,
      { x: 3, y: 3, colorHex: "#00FF00" },
    ]);
    const repainted = pendingEdrawPixels([
      { requestId: "a", pixels: [red] },
      { requestId: "b", pixels: [{ ...red, colorHex: "#00FF00" }] },
    ]);
    expect(repainted).toHaveLength(1);
    expect(repainted[0]!.colorHex).toBe("#00FF00");
  });

  it("envia em sequência sem bloquear novos lotes e avisa as mudanças de estado", async () => {
    const calls: Array<{ requestId: string; pixels: EdrawPaintPixelInput[] }> = [];
    const first = deferred<EdrawPaintResult>();
    const second = deferred<EdrawPaintResult>();
    const states: EdrawPaintQueueState[] = [];
    const succeeded: EdrawPaintBatch[] = [];
    const failed: EdrawPaintBatch[] = [];
    const queue = new EdrawPaintQueue({
      send: (requestId, pixels) => {
        calls.push({ requestId, pixels });
        return calls.length === 1 ? first.promise : second.promise;
      },
      onSuccess: (batch) => succeeded.push(batch),
      onError: (batch) => failed.push(batch),
      onChange: (state) => states.push(state),
    });

    expect(queue.enqueue([red], "a")).toBe(true);
    expect(queue.enqueue([blue], "b")).toBe(true);
    expect(queue.pendingPixelCount()).toBe(2);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual({ requestId: "a", pixels: [red] });

    first.resolve(resultFor([red]));
    await tick();
    expect(succeeded.map((batch) => batch.requestId)).toEqual(["a"]);
    expect(calls).toHaveLength(2);
    expect(calls[1]).toEqual({ requestId: "b", pixels: [blue] });
    expect(queue.snapshot().pending.map((batch) => batch.requestId)).toEqual(["b"]);

    second.resolve(resultFor([blue]));
    await tick();
    expect(succeeded.map((batch) => batch.requestId)).toEqual(["a", "b"]);
    expect(failed).toEqual([]);
    expect(queue.snapshot()).toEqual({ pending: [], status: "idle" });
    expect(states.some((state) => state.status === "sending")).toBe(true);
    expect(states.at(-1)).toEqual({ pending: [], status: "idle" });
  });

  it("repete falha de rede com backoff e entrega sucesso na tentativa seguinte", async () => {
    const waits: number[] = [];
    const statuses: string[] = [];
    let attempts = 0;
    const succeeded: EdrawPaintBatch[] = [];
    const queue = new EdrawPaintQueue({
      send: async (_requestId, pixels) => {
        attempts += 1;
        if (attempts < 3) throw new TypeError("Failed to fetch");
        return resultFor(pixels);
      },
      onSuccess: (batch) => succeeded.push(batch),
      onError: () => {
        throw new Error("não deveria falhar");
      },
      onChange: (state) => statuses.push(state.status),
      wait: async (ms) => {
        waits.push(ms);
      },
    });
    queue.enqueue([red], "a");
    await tick();
    await tick();
    await tick();
    expect(attempts).toBe(3);
    expect(waits).toEqual([300, 600]);
    expect(statuses).toContain("retrying");
    expect(succeeded).toHaveLength(1);
    expect(queue.snapshot()).toEqual({ pending: [], status: "idle" });
  });

  it("não repete erro de contrato e devolve o erro definitivo removendo o lote", async () => {
    const errors: unknown[] = [];
    const waits: number[] = [];
    let attempts = 0;
    const queue = new EdrawPaintQueue({
      send: async () => {
        attempts += 1;
        throw new ApiError(400, "EDRAW_SEM_ENERGIA", "Sem energia");
      },
      onSuccess: () => {
        throw new Error("não deveria pintar");
      },
      onError: (_batch, error) => errors.push(error),
      wait: async (ms) => {
        waits.push(ms);
      },
    });
    queue.enqueue([red], "a");
    await tick();
    expect(attempts).toBe(1);
    expect(waits).toEqual([]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(ApiError);
    expect(queue.snapshot()).toEqual({ pending: [], status: "idle" });
  });

  it("desiste depois do máximo de tentativas e respeita o limite da fila", async () => {
    const errors: unknown[] = [];
    let attempts = 0;
    const queue = new EdrawPaintQueue({
      send: async () => {
        attempts += 1;
        throw new TypeError("Failed to fetch");
      },
      onSuccess: () => undefined,
      onError: (_batch, error) => errors.push(error),
      wait: async () => undefined,
      maxRetries: 2,
      maxQueued: 2,
    });
    expect(queue.enqueue([red], "a")).toBe(true);
    expect(queue.enqueue([blue], "b")).toBe(true);
    expect(queue.enqueue([{ x: 3, y: 3, colorHex: "#FFFFFF" }], "c")).toBe(false);
    await tick();
    await tick();
    await tick();
    await tick();
    await tick();
    // Dois lotes x (1 + 2 retries) = 6 chamadas no total.
    expect(attempts).toBe(6);
    expect(errors).toHaveLength(2);
    expect(queue.snapshot()).toEqual({ pending: [], status: "idle" });
  });

  it("descarta lotes e para de entregar callbacks depois de destruída", async () => {
    const pending = deferred<EdrawPaintResult>();
    const succeeded: EdrawPaintBatch[] = [];
    const queue = new EdrawPaintQueue({
      send: () => pending.promise,
      onSuccess: (batch) => succeeded.push(batch),
      onError: () => undefined,
    });
    queue.enqueue([red], "a");
    queue.enqueue([blue], "b");
    queue.dispose();
    expect(queue.enqueue([red], "c")).toBe(false);
    pending.resolve(resultFor([red]));
    await tick();
    expect(succeeded).toEqual([]);
    expect(queue.snapshot().pending).toEqual([]);
  });
});
