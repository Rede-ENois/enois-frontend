import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";
import type { BrowserExecutionStore } from "@/types/application/cooperative-network/browser-execution-store";
import type { BrowserIdentityStore } from "@/types/application/cooperative-network/browser-identity-store";
import type { BrowserNodeApi } from "@/types/application/cooperative-network/browser-node-api";
import type { BrowserNodeLimits } from "@/types/application/cooperative-network/browser-node-limits";
import type { BrowserWorkerRequest } from "@/types/application/cooperative-network/browser-worker-request";
import { afterEach, describe, expect, it } from "vitest";

import { base64UrlEncode } from "../encoding/base64url";
import { MemoryBrowserExecutionStore } from "../execution/memory-execution-store";
import { executeWorkerRequest } from "../execution/worker-core";
import { MemoryBrowserIdentityStore } from "../identity/memory-identity-store";
import { createFakeBrowserNodeApi } from "../testing/fake-browser-node-api";
import type { FakeBrowserWorker } from "../testing/fake-browser-worker";
import { createFakeWorkerFactory } from "../testing/fake-browser-worker";
import { BrowserNodeRuntime } from "./browser-node-runtime";

const OWNER = "user-1";
const EMPTY_DIGEST = "47DEQpj8HBSa-_TImW-5JCeuQpE";
const CAPABILITIES: BrowserCapabilities = {
  webCrypto: true,
  indexedDb: true,
  opfs: false,
  webRtc: false,
  webWorker: true,
  wasm: false,
};
const LIMITS: BrowserNodeLimits = {
  storageMb: 256,
  bandwidthMbps: 5,
  processingEnabled: true,
  storageEnabled: true,
};
const EMPTY_ENVELOPE = {
  idempotencyKey: "task-1",
  task: { kind: "SHA256_DIGEST" as const, payload: { dataBase64Url: "" } },
};

function realHandler(request: BrowserWorkerRequest, worker: FakeBrowserWorker): void {
  void executeWorkerRequest(request).then((response) => {
    if (response) worker.respond(response);
  });
}

async function waitFor(check: () => boolean, attempts = 400): Promise<void> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  throw new Error("condição não atendida no runtime");
}

const runtimes: BrowserNodeRuntime[] = [];

function setup(
  options: {
    visible?: boolean;
    capabilities?: BrowserCapabilities;
    onPost?: (request: BrowserWorkerRequest, worker: FakeBrowserWorker) => void;
    executionStore?: BrowserExecutionStore;
  } = {},
) {
  let nowMs = Date.parse("2026-12-29T12:00:00.000Z");
  let visible = options.visible ?? true;
  const fake = createFakeBrowserNodeApi(() => nowMs);
  const identityStore = new MemoryBrowserIdentityStore();
  const executionStore = options.executionStore ?? new MemoryBrowserExecutionStore();
  const harness = createFakeWorkerFactory(options.onPost ?? realHandler);
  const runtime = new BrowserNodeRuntime({
    api: fake.api,
    store: identityStore,
    executionStore,
    capabilities: options.capabilities ?? CAPABILITIES,
    now: () => nowMs,
    runtimeVersion: "test-runtime-1",
    heartbeatIntervalMs: 3_600_000,
    renewWindowMs: 120_000,
    isVisible: () => visible,
    workerFactory: harness.factory,
  });
  runtimes.push(runtime);
  return {
    runtime,
    fake,
    identityStore,
    executionStore,
    harness,
    advance: (ms: number) => {
      nowMs += ms;
    },
    setVisible: (value: boolean) => {
      visible = value;
    },
    now: () => nowMs,
  };
}

afterEach(() => {
  while (runtimes.length > 0) runtimes.pop()!.dispose();
});

describe("runtime do Browser Node com executor local", () => {
  it("continua ativo sem Web Worker, mas não executa nada e recusa tarefas", async () => {
    const { runtime, fake, harness } = setup({
      capabilities: { ...CAPABILITIES, webWorker: false },
    });
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { limits: LIMITS });
    await expect(
      runtime.grantPermission(active.nodeId!, "TASK_EXECUTE", 300),
    ).rejects.toMatchObject({
      code: "BROWSER_PERMISSION_CAPABILITY_MISSING",
    });
    expect(active.phase).toBe("active");
    expect(active.execution).toMatchObject({
      state: "unavailable",
      workerSupported: false,
      queued: 0,
      completed: 0,
    });
    await expect(runtime.submitTask(OWNER, EMPTY_ENVELOPE)).rejects.toMatchObject({
      code: "BROWSER_PERMISSION_REQUIRED",
    });
    expect(harness.workers).toHaveLength(0);
    expect(fake.calls).toEqual(["challenge:REGISTER", "register", "heartbeat", "grantPermission"]);
  });

  it("só executa com processamento permitido; atualizar limites liga o executor", async () => {
    const { runtime, harness } = setup();
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, {
      limits: { ...LIMITS, processingEnabled: false },
    });
    expect(active.execution.state).toBe("paused");
    await expect(runtime.submitTask(OWNER, EMPTY_ENVELOPE)).rejects.toMatchObject({
      code: "PROCESSING_DISABLED",
    });
    expect(harness.workers).toHaveLength(0);

    await runtime.updateLimits(OWNER, { ...LIMITS, processingEnabled: true });
    await runtime.grantPermission(active.nodeId!, "TASK_EXECUTE", 300);
    expect(runtime.getSnapshot().execution.state).toBe("idle");

    const submitted = await runtime.submitTask(OWNER, EMPTY_ENVELOPE);
    await waitFor(() => runtime.getTask(OWNER, submitted.jobId)?.status === "SUCCEEDED");
    const done = runtime.getTask(OWNER, submitted.jobId)!;
    expect(done.result?.digestBase64Url).toBe("47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU");
    expect(done.result?.digestBase64Url).not.toBe(EMPTY_DIGEST);
    expect(runtime.getSnapshot().execution).toMatchObject({
      state: "idle",
      workerSupported: true,
      queued: 0,
      running: false,
      completed: 1,
      failed: 0,
      lastErrorCode: null,
    });
    expect(harness.workers).toHaveLength(1);
    expect(runtime.listTasks(OWNER)).toHaveLength(1);
  });

  it("aba invisível pausa a execução; ficar visível retoma a fila persistida", async () => {
    const { runtime, fake, harness, setVisible } = setup({ visible: false });
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { limits: LIMITS });
    await runtime.grantPermission(active.nodeId!, "TASK_EXECUTE", 300);
    expect(fake.calls).toEqual(["challenge:REGISTER", "register", "grantPermission"]);

    const job = await runtime.submitTask(OWNER, EMPTY_ENVELOPE);
    await waitFor(() => runtime.getTask(OWNER, job.jobId)?.status === "QUEUED");
    expect(harness.workers).toHaveLength(0);
    expect(runtime.getSnapshot().execution).toMatchObject({
      state: "paused",
      queued: 1,
      running: false,
    });

    setVisible(true);
    await runtime.tick();
    await waitFor(() => runtime.getTask(OWNER, job.jobId)?.status === "SUCCEEDED");
    expect(harness.workers).toHaveLength(1);
    expect(runtime.getSnapshot().execution).toMatchObject({
      state: "idle",
      queued: 0,
      running: false,
      completed: 1,
    });
  });

  it("suspender a aba devolve o job em andamento para a fila e bootstrap retoma quando visível", async () => {
    let hold = true;
    const { runtime, harness } = setup({
      onPost: (request, worker) => {
        if (!hold) realHandler(request, worker);
      },
    });
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { limits: LIMITS });
    await runtime.grantPermission(active.nodeId!, "TASK_EXECUTE", 300);
    const job = await runtime.submitTask(OWNER, EMPTY_ENVELOPE);
    await waitFor(
      () => runtime.getTask(OWNER, job.jobId)?.status === "RUNNING" && harness.workers.length === 1,
    );

    runtime.suspend();
    await waitFor(() => runtime.getTask(OWNER, job.jobId)?.status === "QUEUED");
    expect(harness.workers[0].terminateCount).toBe(1);
    expect(runtime.getSnapshot().execution).toMatchObject({
      state: "paused",
      queued: 1,
      running: false,
    });

    hold = false;
    await runtime.bootstrap(OWNER);
    await waitFor(() => runtime.getTask(OWNER, job.jobId)?.status === "SUCCEEDED");
    expect(harness.workers).toHaveLength(2);
    expect(runtime.getTask(OWNER, job.jobId)?.attempts).toBe(1);
    expect(runtime.getSnapshot().execution).toMatchObject({ completed: 1, queued: 0 });
  });

  it("desativar pausa e preserva a fila; reativar executa o que ficou pendente", async () => {
    const { runtime, executionStore, harness, setVisible } = setup({ visible: false });
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { limits: LIMITS });
    await runtime.grantPermission(active.nodeId!, "TASK_EXECUTE", 300);
    const job = await runtime.submitTask(OWNER, EMPTY_ENVELOPE);
    await waitFor(() => runtime.getTask(OWNER, job.jobId)?.status === "QUEUED");

    await runtime.deactivate(OWNER);
    expect(runtime.getSnapshot().phase).toBe("inactive");
    expect(await executionStore.list(OWNER)).toHaveLength(1);
    await expect(runtime.submitTask(OWNER, EMPTY_ENVELOPE)).rejects.toMatchObject({
      code: "NOT_ACTIVE",
    });
    expect(harness.workers).toHaveLength(0);

    await runtime.activate(OWNER, { limits: LIMITS });
    setVisible(true);
    await runtime.tick();
    await waitFor(() => runtime.getTask(OWNER, job.jobId)?.status === "SUCCEEDED");
    expect(harness.workers).toHaveLength(1);
    expect(runtime.getSnapshot().execution.completed).toBe(1);
  });

  it("revogar o dispositivo local encerra o worker e apaga a fila guardada", async () => {
    const { runtime, executionStore, harness } = setup({ onPost: () => undefined });
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { limits: LIMITS });
    await runtime.grantPermission(active.nodeId!, "TASK_EXECUTE", 300);
    const job = await runtime.submitTask(OWNER, EMPTY_ENVELOPE);
    await waitFor(
      () => runtime.getTask(OWNER, job.jobId)?.status === "RUNNING" && harness.workers.length === 1,
    );

    await runtime.revoke(OWNER, active.nodeId!);
    expect(harness.workers[0].terminateCount).toBe(1);
    expect(await executionStore.list(OWNER)).toHaveLength(0);
    expect(runtime.getSnapshot()).toMatchObject({
      phase: "inactive",
      nodeId: null,
    });
    expect(runtime.getSnapshot().execution).toMatchObject({
      queued: 0,
      running: false,
      completed: 0,
      failed: 0,
    });
    expect(runtime.getIdentityForTests()).toBeNull();
  });

  it("revogação descoberta no heartbeat limpa a fila e para o executor", async () => {
    const { runtime, fake, executionStore, harness, setVisible } = setup({ visible: false });
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { limits: LIMITS });
    await runtime.grantPermission(active.nodeId!, "TASK_EXECUTE", 300);
    const job = await runtime.submitTask(OWNER, EMPTY_ENVELOPE);
    await waitFor(() => runtime.getTask(OWNER, job.jobId)?.status === "QUEUED");
    fake.state.nodes.get(active.nodeId!)!.status = "REVOKED";

    setVisible(true);
    await runtime.tick();

    expect(runtime.getSnapshot().phase).toBe("revoked");
    expect(runtime.getSnapshot().errorCode).toBe("BROWSER_NODE_REVOKED");
    expect(await executionStore.list(OWNER)).toHaveLength(0);
    expect(runtime.getSnapshot().execution).toMatchObject({ queued: 0, running: false });
    expect(harness.workers).toHaveLength(0);
  });

  it("recarrega a fila persistida em um runtime novo e recupera job em execução", async () => {
    const ctx = setup({ visible: false });
    await ctx.runtime.bootstrap(OWNER);
    await ctx.runtime.activate(OWNER, { limits: LIMITS });
    await ctx.runtime.grantPermission(ctx.runtime.getSnapshot().nodeId!, "TASK_EXECUTE", 300);
    const job = await ctx.runtime.submitTask(OWNER, {
      idempotencyKey: "recover-1",
      task: {
        kind: "SHA256_DIGEST",
        payload: { dataBase64Url: base64UrlEncode(new TextEncoder().encode("abc")) },
      },
    });
    await waitFor(() => ctx.runtime.getTask(OWNER, job.jobId)?.status === "QUEUED");
    ctx.runtime.dispose();

    const secondRuntime = new BrowserNodeRuntime({
      api: ctx.fake.api,
      store: ctx.identityStore,
      executionStore: ctx.executionStore,
      capabilities: CAPABILITIES,
      now: ctx.now,
      runtimeVersion: "test-runtime-1",
      heartbeatIntervalMs: 3_600_000,
      renewWindowMs: 120_000,
      isVisible: () => true,
      workerFactory: ctx.harness.factory,
    });
    runtimes.push(secondRuntime);

    const snapshot = await secondRuntime.bootstrap(OWNER);
    expect(snapshot.phase).toBe("active");
    await waitFor(() => secondRuntime.getTask(OWNER, job.jobId)?.status === "SUCCEEDED");
    expect(ctx.harness.workers).toHaveLength(1);
    expect(secondRuntime.getSnapshot().execution).toMatchObject({
      state: "idle",
      completed: 1,
      queued: 0,
    });
    expect(snapshot.ownerUserId).toBe(OWNER);
  });

  it("erro no store de execução não quebra a identidade nem o heartbeat", async () => {
    const broken: BrowserExecutionStore = {
      list: async () => {
        throw new Error("IndexedDB bloqueado");
      },
      save: async () => undefined,
      delete: async () => undefined,
      clear: async () => undefined,
    };
    const { runtime, fake, harness } = setup({ executionStore: broken });
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { limits: LIMITS });
    await runtime.grantPermission(active.nodeId!, "TASK_EXECUTE", 300);

    expect(active.phase).toBe("active");
    expect(active.execution).toMatchObject({
      state: "error",
      lastErrorCode: "EXECUTION_STORE_UNAVAILABLE",
    });
    await expect(runtime.submitTask(OWNER, EMPTY_ENVELOPE)).rejects.toMatchObject({
      code: "EXECUTION_STORE_UNAVAILABLE",
    });
    expect(fake.calls).toEqual([
      "challenge:REGISTER",
      "register",
      "heartbeat",
      "grantPermission",
      "consumePermission",
    ]);
    expect(harness.workers).toHaveLength(0);
  });

  it("cancelTask encerra o worker e marca a tarefa como cancelada", async () => {
    const { runtime, harness } = setup({ onPost: () => undefined });
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { limits: LIMITS });
    await runtime.grantPermission(active.nodeId!, "TASK_EXECUTE", 300);
    const job = await runtime.submitTask(OWNER, EMPTY_ENVELOPE);
    await waitFor(
      () => runtime.getTask(OWNER, job.jobId)?.status === "RUNNING" && harness.workers.length === 1,
    );

    const cancelled = await runtime.cancelTask(OWNER, job.jobId);
    expect(cancelled.status).toBe("CANCELLED");
    await waitFor(() => harness.workers[0].terminateCount === 1);
    expect(runtime.getSnapshot().execution).toMatchObject({
      queued: 0,
      running: false,
      failed: 0,
    });
  });
});
