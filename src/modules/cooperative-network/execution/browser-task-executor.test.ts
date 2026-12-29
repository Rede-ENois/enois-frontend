import type { BrowserExecutionJob } from "@/types/application/cooperative-network/browser-execution-job";
import type { BrowserExecutionPolicy } from "@/types/application/cooperative-network/browser-execution-policy";
import type { BrowserExecutionStore } from "@/types/application/cooperative-network/browser-execution-store";
import type { BrowserWorkerRequest } from "@/types/application/cooperative-network/browser-worker-request";
import { describe, expect, it } from "vitest";

import { base64UrlEncode } from "../encoding/base64url";
import type { FakeBrowserWorker } from "../testing/fake-browser-worker";
import { createFakeWorkerFactory } from "../testing/fake-browser-worker";
import { BrowserTaskExecutor } from "./browser-task-executor";
import { DEFAULT_EXECUTION_POLICY } from "./execution-policy";
import { MemoryBrowserExecutionStore } from "./memory-execution-store";
import { sha256Base64Url } from "./sha256";
import { executeWorkerRequest } from "./worker-core";

const OWNER = "owner-1";
const EMPTY_DIGEST = "47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU";
const NOW = Date.parse("2026-12-29T12:00:00.000Z");
const ENVELOPE_KIND = "SHA256_DIGEST" as const;

function bytesOf(text: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(text);
  return new Uint8Array(encoded);
}

function envelope(key: string, bytes = new Uint8Array()) {
  return {
    idempotencyKey: key,
    task: { kind: ENVELOPE_KIND, payload: { dataBase64Url: base64UrlEncode(bytes) } },
  };
}

function realHandler(request: BrowserWorkerRequest, worker: FakeBrowserWorker): void {
  void executeWorkerRequest(request).then((response) => {
    if (response) worker.respond(response);
  });
}

function setup(
  options: {
    onPost?: (request: BrowserWorkerRequest, worker: FakeBrowserWorker) => void;
    policy?: BrowserExecutionPolicy;
    store?: BrowserExecutionStore;
    noWorker?: boolean;
  } = {},
) {
  const store = options.store ?? new MemoryBrowserExecutionStore();
  const harness = createFakeWorkerFactory(options.onPost ?? realHandler);
  let nowMs = NOW;
  const executor = new BrowserTaskExecutor({
    store,
    createWorker: options.noWorker ? null : harness.factory,
    policy: options.policy ?? DEFAULT_EXECUTION_POLICY,
    now: () => nowMs,
  });
  return {
    executor,
    store,
    harness,
    advance: (ms: number) => {
      nowMs += ms;
    },
  };
}

async function waitFor(check: () => boolean, attempts = 400): Promise<void> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  throw new Error("condição não atendida no executor");
}

async function waitForAsync(check: () => Promise<boolean>, attempts = 400): Promise<void> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  throw new Error("condição assíncrona não atendida no executor");
}

function storedJob(overrides: Partial<BrowserExecutionJob>): BrowserExecutionJob {
  return {
    version: 1,
    ownerUserId: OWNER,
    jobId: "job_base",
    idempotencyKey: "base",
    kind: ENVELOPE_KIND,
    payload: { dataBase64Url: base64UrlEncode(bytesOf("abc")) },
    payloadBytes: 3,
    timeoutMs: 1_000,
    cpuMs: 500,
    attempts: 0,
    status: "QUEUED",
    result: null,
    errorCode: null,
    createdAt: new Date(NOW).toISOString(),
    startedAt: null,
    finishedAt: null,
    ...overrides,
  };
}

describe("executor local do Browser Node", () => {
  it("executa em worker isolado, valida o digest na thread principal e persiste o resultado", async () => {
    const { executor, store, harness } = setup();
    await executor.load(OWNER);
    executor.resume();

    const payload = bytesOf("abc");
    const submitted = await executor.enqueue(OWNER, envelope("k1", payload));
    expect(submitted.status).toBe("QUEUED");

    await waitFor(() => executor.get(OWNER, submitted.jobId)?.status === "SUCCEEDED");
    const done = executor.get(OWNER, submitted.jobId)!;
    expect(done.attempts).toBe(1);
    expect(done.result).toEqual({
      kind: ENVELOPE_KIND,
      digestBase64Url: await sha256Base64Url(payload),
      byteLength: 3,
    });
    expect(harness.workers).toHaveLength(1);
    expect(harness.workers[0].posted[0]).toMatchObject({
      protocol: 1,
      type: "execute",
      jobId: submitted.jobId,
      kind: ENVELOPE_KIND,
      payload: { dataBase64Url: base64UrlEncode(payload) },
      cpuMs: 5_000,
    });
    expect(harness.workers[0].terminateCount).toBe(1);

    const stored = await store.list(OWNER);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ jobId: submitted.jobId, status: "SUCCEEDED" });
    expect(stored[0].result).toEqual(done.result);
    expect(executor.getSnapshot()).toMatchObject({
      state: "idle",
      workerSupported: true,
      queued: 0,
      running: false,
      completed: 1,
      failed: 0,
      lastErrorCode: null,
    });
  });

  it("é idempotente por chave: duplicata igual não executa de novo e chave com outro payload conflita", async () => {
    const { executor, harness } = setup();
    await executor.load(OWNER);

    const payload = bytesOf("abc");
    const first = await executor.enqueue(OWNER, envelope("same", payload));
    const second = await executor.enqueue(OWNER, envelope("same", payload));
    expect(second.jobId).toBe(first.jobId);
    expect(second.status).toBe("QUEUED");
    expect(executor.list(OWNER)).toHaveLength(1);
    expect(harness.workers).toHaveLength(0);

    await expect(executor.enqueue(OWNER, envelope("same", bytesOf("outro")))).rejects.toMatchObject(
      { code: "IDEMPOTENCY_CONFLICT" },
    );

    executor.resume();
    await waitFor(() => executor.get(OWNER, first.jobId)?.status === "SUCCEEDED");
    const again = await executor.enqueue(OWNER, envelope("same", payload));
    expect(again.jobId).toBe(first.jobId);
    expect(again.status).toBe("SUCCEEDED");
    expect(harness.workers).toHaveLength(1);
  });

  it("recusa tipo fora da allowlist, payload com código e limites inválidos sem criar worker", async () => {
    const { executor, harness } = setup();
    await executor.load(OWNER);
    executor.resume();

    await expect(
      executor.enqueue(OWNER, {
        idempotencyKey: "bad-kind",
        task: { kind: "EVAL", payload: { dataBase64Url: "" } },
      }),
    ).rejects.toMatchObject({ code: "TASK_KIND_UNSUPPORTED" });
    await expect(
      executor.enqueue(OWNER, {
        idempotencyKey: "bad-payload",
        task: { kind: ENVELOPE_KIND, payload: { dataBase64Url: "", code: "alert(1)" } },
      }),
    ).rejects.toMatchObject({ code: "TASK_PAYLOAD_INVALID" });
    await expect(
      executor.enqueue(OWNER, {
        idempotencyKey: "bad-timeout",
        task: { kind: ENVELOPE_KIND, payload: { dataBase64Url: "" } },
        timeoutMs: 999_999,
      }),
    ).rejects.toMatchObject({ code: "TASK_LIMITS_INVALID" });

    expect(harness.workers).toHaveLength(0);
    expect(executor.list(OWNER)).toHaveLength(0);
    expect(executor.getSnapshot()).toMatchObject({ state: "idle", queued: 0, completed: 0 });
  });

  it("aplica tetos de itens, bytes e entrada da fila local", async () => {
    const byItems = setup({
      policy: { ...DEFAULT_EXECUTION_POLICY, maxQueueItems: 1 },
    });
    await byItems.executor.load(OWNER);
    await byItems.executor.enqueue(OWNER, envelope("a"));
    await expect(byItems.executor.enqueue(OWNER, envelope("b"))).rejects.toMatchObject({
      code: "QUEUE_FULL",
    });

    const byBytes = setup({
      policy: { ...DEFAULT_EXECUTION_POLICY, maxQueueBytes: 4, maxInputBytes: 5 },
    });
    await byBytes.executor.load(OWNER);
    await byBytes.executor.enqueue(OWNER, envelope("a", bytesOf("abc")));
    await expect(
      byBytes.executor.enqueue(OWNER, envelope("b", bytesOf("de"))),
    ).rejects.toMatchObject({ code: "QUEUE_FULL" });
    await expect(
      byBytes.executor.enqueue(OWNER, envelope("c", bytesOf("abcdef"))),
    ).rejects.toMatchObject({ code: "TASK_TOO_LARGE" });
    expect(byBytes.executor.list(OWNER)).toHaveLength(1);
  });

  it("marca TIMED_OUT, encerra o worker e segue para a próxima tarefa da fila", async () => {
    let calls = 0;
    const { executor, harness } = setup({
      onPost: (request, worker) => {
        calls += 1;
        if (calls >= 2) realHandler(request, worker);
      },
    });
    await executor.load(OWNER);
    const first = await executor.enqueue(OWNER, {
      ...envelope("timeout", bytesOf("abc")),
      timeoutMs: 15,
    });
    const second = await executor.enqueue(OWNER, envelope("next", bytesOf("abc")));
    executor.resume();

    await waitFor(
      () =>
        executor.get(OWNER, first.jobId)?.status === "TIMED_OUT" &&
        executor.get(OWNER, second.jobId)?.status === "SUCCEEDED",
    );
    expect(executor.get(OWNER, first.jobId)?.errorCode).toBe("TASK_TIMEOUT");
    expect(executor.get(OWNER, first.jobId)?.result).toBeNull();
    expect(harness.workers).toHaveLength(2);
    expect(harness.workers[0].terminateCount).toBe(1);
    expect(executor.getSnapshot()).toMatchObject({
      state: "idle",
      queued: 0,
      failed: 1,
      completed: 1,
      lastErrorCode: "TASK_TIMEOUT",
    });
  });

  it("cancela tarefa na fila e tarefa em execução, encerrando o worker", async () => {
    const { executor, harness } = setup({ onPost: () => undefined });
    await executor.load(OWNER);
    const cancelledQueued = await executor.enqueue(OWNER, envelope("queued"));
    const runningJob = await executor.enqueue(OWNER, envelope("running"));

    const queuedResult = await executor.cancel(OWNER, cancelledQueued.jobId);
    expect(queuedResult).toMatchObject({ status: "CANCELLED", errorCode: "TASK_CANCELLED" });

    executor.resume();
    await waitFor(
      () =>
        executor.get(OWNER, runningJob.jobId)?.status === "RUNNING" && harness.workers.length === 1,
    );
    const runningResult = await executor.cancel(OWNER, runningJob.jobId);
    expect(runningResult).toMatchObject({ status: "CANCELLED", errorCode: "TASK_CANCELLED" });
    await waitFor(() => harness.workers[0].terminateCount === 1);
    await waitFor(() => executor.getSnapshot().queued === 0 && !executor.getSnapshot().running);
    expect(executor.getSnapshot()).toMatchObject({ failed: 0, completed: 0 });
    expect((await executor.cancel(OWNER, runningJob.jobId)).status).toBe("CANCELLED");
    await expect(executor.cancel(OWNER, "job_missing")).rejects.toMatchObject({
      code: "TASK_NOT_FOUND",
    });
  });

  it("rejeita resultado adulterado na validação independente e não confia no worker", async () => {
    const wrongDigest = setup({
      onPost: (request, worker) => {
        worker.respond({
          protocol: 1,
          type: "result",
          jobId: request.jobId,
          result: { kind: ENVELOPE_KIND, digestBase64Url: EMPTY_DIGEST, byteLength: 3 },
        });
      },
    });
    await wrongDigest.executor.load(OWNER);
    wrongDigest.executor.resume();
    const forged = await wrongDigest.executor.enqueue(OWNER, envelope("forged", bytesOf("abc")));
    await waitFor(() => wrongDigest.executor.get(OWNER, forged.jobId)?.status === "FAILED");
    expect(wrongDigest.executor.get(OWNER, forged.jobId)).toMatchObject({
      status: "FAILED",
      errorCode: "RESULT_INVALID",
      result: null,
    });
    expect(wrongDigest.executor.getSnapshot()).toMatchObject({
      failed: 1,
      completed: 0,
      lastErrorCode: "RESULT_INVALID",
    });

    const wrongSize = setup({
      onPost: (request, worker) => {
        worker.respond({
          protocol: 1,
          type: "result",
          jobId: request.jobId,
          result: {
            kind: ENVELOPE_KIND,
            digestBase64Url: "ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0",
            byteLength: 99,
          },
        });
      },
    });
    await wrongSize.executor.load(OWNER);
    wrongSize.executor.resume();
    const sized = await wrongSize.executor.enqueue(OWNER, envelope("size", bytesOf("abc")));
    await waitFor(() => wrongSize.executor.get(OWNER, sized.jobId)?.status === "FAILED");
    expect(wrongSize.executor.get(OWNER, sized.jobId)?.errorCode).toBe("RESULT_INVALID");
    expect(wrongSize.harness.workers).toHaveLength(1);

    const malformed = setup({
      policy: { ...DEFAULT_EXECUTION_POLICY, maxAttempts: 1 },
      onPost: (request, worker) => {
        worker.respond({
          protocol: 1,
          type: "result",
          jobId: request.jobId,
          result: { kind: ENVELOPE_KIND, digestBase64Url: EMPTY_DIGEST, byteLength: 0, extra: 1 },
        });
      },
    });
    await malformed.executor.load(OWNER);
    malformed.executor.resume();
    const badShape = await malformed.executor.enqueue(OWNER, envelope("shape"));
    await waitFor(() => malformed.executor.get(OWNER, badShape.jobId)?.status === "FAILED");
    expect(malformed.executor.get(OWNER, badShape.jobId)?.errorCode).toBe("WORKER_ERROR");
  });

  it("repete falha transitória do worker até o teto de tentativas e desiste com FAILED", async () => {
    let calls = 0;
    const flaky = setup({
      policy: { ...DEFAULT_EXECUTION_POLICY, maxAttempts: 3 },
      onPost: (request, worker) => {
        calls += 1;
        if (calls < 3) {
          worker.respond({
            protocol: 1,
            type: "error",
            jobId: request.jobId,
            code: "WORKER_FAILED",
          });
          return;
        }
        realHandler(request, worker);
      },
    });
    await flaky.executor.load(OWNER);
    flaky.executor.resume();
    const retried = await flaky.executor.enqueue(OWNER, envelope("retry", bytesOf("abc")));
    await waitFor(() => flaky.executor.get(OWNER, retried.jobId)?.status === "SUCCEEDED");
    expect(calls).toBe(3);
    expect(flaky.executor.get(OWNER, retried.jobId)?.attempts).toBe(3);
    expect(flaky.harness.workers).toHaveLength(3);
    expect(flaky.executor.getSnapshot()).toMatchObject({ completed: 1, failed: 0 });

    const broken = setup({
      policy: { ...DEFAULT_EXECUTION_POLICY, maxAttempts: 2 },
      onPost: (request, worker) => {
        worker.respond({
          protocol: 1,
          type: "error",
          jobId: request.jobId,
          code: "WORKER_ERROR",
        });
      },
    });
    await broken.executor.load(OWNER);
    broken.executor.resume();
    const failed = await broken.executor.enqueue(OWNER, envelope("broken"));
    await waitFor(() => broken.executor.get(OWNER, failed.jobId)?.status === "FAILED");
    expect(broken.executor.get(OWNER, failed.jobId)).toMatchObject({
      status: "FAILED",
      errorCode: "WORKER_ERROR",
      attempts: 2,
      result: null,
    });
    expect(broken.harness.workers).toHaveLength(2);
    expect(broken.executor.getSnapshot()).toMatchObject({
      failed: 1,
      lastErrorCode: "WORKER_ERROR",
    });
  });

  it("pausar devolve o job em execução para a fila sem gastar tentativa e retomar reexecuta", async () => {
    let hold = true;
    const { executor, harness } = setup({
      onPost: (request, worker) => {
        if (!hold) realHandler(request, worker);
      },
    });
    await executor.load(OWNER);
    executor.resume();
    const job = await executor.enqueue(OWNER, envelope("pause", bytesOf("abc")));
    await waitFor(
      () => executor.get(OWNER, job.jobId)?.status === "RUNNING" && harness.workers.length === 1,
    );

    executor.pause();
    await waitFor(() => executor.get(OWNER, job.jobId)?.status === "QUEUED");
    expect(executor.get(OWNER, job.jobId)?.attempts).toBe(0);
    expect(harness.workers[0].terminateCount).toBe(1);
    expect(executor.getSnapshot()).toMatchObject({
      state: "paused",
      queued: 1,
      running: false,
    });

    hold = false;
    executor.resume();
    await waitFor(() => executor.get(OWNER, job.jobId)?.status === "SUCCEEDED");
    expect(harness.workers).toHaveLength(2);
    expect(executor.get(OWNER, job.jobId)?.attempts).toBe(1);
  });

  it("recupera jobs interrompidos após recarga, esgota tentativas e revalida registros corrompidos", async () => {
    const store = new MemoryBrowserExecutionStore();
    const iso = new Date(NOW).toISOString();
    await store.save(
      storedJob({
        jobId: "job_running",
        idempotencyKey: "running",
        status: "RUNNING",
        attempts: 1,
        startedAt: iso,
        createdAt: new Date(NOW + 1).toISOString(),
      }),
    );
    await store.save(
      storedJob({
        jobId: "job_queued",
        idempotencyKey: "queued",
        status: "QUEUED",
        createdAt: new Date(NOW + 2).toISOString(),
      }),
    );
    await store.save(
      storedJob({
        jobId: "job_exhausted",
        idempotencyKey: "exhausted",
        status: "RUNNING",
        attempts: 3,
        startedAt: iso,
        createdAt: new Date(NOW + 3).toISOString(),
      }),
    );

    const { executor, harness } = setup({ store });
    await executor.load(OWNER);

    let restored = await store.list(OWNER);
    expect(restored.find((job) => job.jobId === "job_running")).toMatchObject({
      status: "QUEUED",
      attempts: 1,
      startedAt: null,
    });
    expect(restored.find((job) => job.jobId === "job_exhausted")).toMatchObject({
      status: "FAILED",
      errorCode: "TASK_INTERRUPTED",
    });
    expect(executor.getSnapshot()).toMatchObject({ queued: 2, failed: 1 });

    executor.resume();
    await waitFor(
      () =>
        executor.get(OWNER, "job_running")?.status === "SUCCEEDED" &&
        executor.get(OWNER, "job_queued")?.status === "SUCCEEDED",
    );
    expect(executor.get(OWNER, "job_running")?.attempts).toBe(2);
    expect(harness.workers).toHaveLength(2);
    expect(executor.getSnapshot()).toMatchObject({ completed: 2, failed: 1, queued: 0 });
    restored = await store.list(OWNER);
    expect(restored).toHaveLength(3);

    const corruptedStore = new MemoryBrowserExecutionStore();
    await corruptedStore.save(
      storedJob({
        jobId: "job_bad_payload",
        idempotencyKey: "bad",
        status: "QUEUED",
        payload: { dataBase64Url: "**" },
      }),
    );
    await corruptedStore.save(
      storedJob({
        jobId: "job_clamped",
        idempotencyKey: "clamped",
        status: "QUEUED",
        timeoutMs: 999_999,
        cpuMs: 999_999,
      }),
    );
    await corruptedStore.save(
      storedJob({
        jobId: "job_bad_result",
        idempotencyKey: "bad-result",
        status: "SUCCEEDED",
        attempts: 1,
        result: { kind: ENVELOPE_KIND, digestBase64Url: "curto", byteLength: 3 },
        finishedAt: new Date(NOW + 5).toISOString(),
      }),
    );
    const corrupted = setup({ store: corruptedStore });
    await corrupted.executor.load(OWNER);
    expect(corrupted.executor.get(OWNER, "job_bad_payload")).toBeNull();
    expect(corrupted.executor.list(OWNER)).toHaveLength(2);
    expect(corrupted.executor.get(OWNER, "job_clamped")).toMatchObject({
      timeoutMs: DEFAULT_EXECUTION_POLICY.defaultTimeoutMs,
      cpuMs: DEFAULT_EXECUTION_POLICY.defaultCpuMs,
    });
    expect(corrupted.executor.get(OWNER, "job_bad_result")).toMatchObject({
      status: "FAILED",
      errorCode: "RESULT_INVALID",
      result: null,
    });
    const repaired = await corruptedStore.list(OWNER);
    expect(repaired.map((job) => job.jobId).sort()).toEqual(["job_bad_result", "job_clamped"]);
    expect(repaired.find((job) => job.jobId === "job_bad_result")).toMatchObject({
      status: "FAILED",
      errorCode: "RESULT_INVALID",
    });
    expect(repaired.find((job) => job.jobId === "job_clamped")).toMatchObject({
      timeoutMs: DEFAULT_EXECUTION_POLICY.defaultTimeoutMs,
      cpuMs: DEFAULT_EXECUTION_POLICY.defaultCpuMs,
    });
  });

  it("podou jobs terminais além do teto mantendo os mais recentes", async () => {
    const { executor, store, harness } = setup({
      policy: { ...DEFAULT_EXECUTION_POLICY, maxTerminalJobs: 2 },
    });
    await executor.load(OWNER);
    executor.resume();
    const first = await executor.enqueue(OWNER, envelope("one"));
    const second = await executor.enqueue(OWNER, envelope("two"));
    const third = await executor.enqueue(OWNER, envelope("three"));

    await waitForAsync(async () => {
      const stored = await store.list(OWNER);
      return (
        harness.workers.length === 3 &&
        executor.getSnapshot().state === "idle" &&
        executor.getSnapshot().queued === 0 &&
        stored.length === 2
      );
    });
    const stored = await store.list(OWNER);
    expect(stored.map((job) => job.jobId)).toEqual([second.jobId, third.jobId]);
    expect(stored.some((job) => job.jobId === first.jobId)).toBe(false);
    expect(executor.getSnapshot()).toMatchObject({ completed: 2, queued: 0 });
  });

  it("expõe erro de armazenamento e ausência de worker sem cair para a thread principal", async () => {
    const broken: BrowserExecutionStore = {
      list: async () => {
        throw new Error("IndexedDB bloqueado");
      },
      save: async () => undefined,
      delete: async () => undefined,
      clear: async () => undefined,
    };
    const brokenSetup = setup({ store: broken });
    await brokenSetup.executor.load(OWNER);
    expect(brokenSetup.executor.getSnapshot()).toMatchObject({
      state: "error",
      lastErrorCode: "EXECUTION_STORE_UNAVAILABLE",
    });
    brokenSetup.executor.resume();
    await expect(brokenSetup.executor.enqueue(OWNER, envelope("a"))).rejects.toMatchObject({
      code: "EXECUTION_STORE_UNAVAILABLE",
    });
    expect(brokenSetup.harness.workers).toHaveLength(0);

    const saveBroken: BrowserExecutionStore = {
      list: async () => [],
      save: async () => {
        throw new Error("disco cheio");
      },
      delete: async () => undefined,
      clear: async () => undefined,
    };
    const saveSetup = setup({ store: saveBroken });
    await saveSetup.executor.load(OWNER);
    saveSetup.executor.resume();
    await expect(saveSetup.executor.enqueue(OWNER, envelope("b"))).rejects.toMatchObject({
      code: "EXECUTION_STORE_UNAVAILABLE",
    });
    expect(saveSetup.executor.list(OWNER)).toHaveLength(0);
    expect(saveSetup.executor.getSnapshot()).toMatchObject({ state: "error" });

    const noWorker = setup({ noWorker: true });
    await noWorker.executor.load(OWNER);
    noWorker.executor.resume();
    expect(noWorker.executor.getSnapshot()).toMatchObject({
      state: "unavailable",
      workerSupported: false,
    });
    await expect(noWorker.executor.enqueue(OWNER, envelope("c"))).rejects.toMatchObject({
      code: "WORKER_UNSUPPORTED",
    });
  });

  it("clear encerra o worker em execução e apaga a fila persistida", async () => {
    const { executor, store, harness } = setup({ onPost: () => undefined });
    await executor.load(OWNER);
    executor.resume();
    const running = await executor.enqueue(OWNER, envelope("clear"));
    await waitFor(
      () =>
        executor.get(OWNER, running.jobId)?.status === "RUNNING" && harness.workers.length === 1,
    );
    await executor.clear(OWNER);
    expect(harness.workers[0].terminateCount).toBe(1);
    expect(executor.list(OWNER)).toHaveLength(0);
    expect(await store.list(OWNER)).toHaveLength(0);
    expect(executor.getSnapshot()).toMatchObject({
      state: "paused",
      queued: 0,
      running: false,
      completed: 0,
      failed: 0,
    });
  });
});
