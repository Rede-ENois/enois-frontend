import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";
import type { BrowserExecutionPolicy } from "@/types/application/cooperative-network/browser-execution-policy";
import type { BrowserNodeApi } from "@/types/application/cooperative-network/browser-node-api";
import type { BrowserNodeLimits } from "@/types/application/cooperative-network/browser-node-limits";
import type { BrowserWorkerRequest } from "@/types/application/cooperative-network/browser-worker-request";
import { afterEach, describe, expect, it } from "vitest";

import { base64UrlEncode } from "../encoding/base64url";
import { DEFAULT_EXECUTION_POLICY } from "../execution/execution-policy";
import { MemoryBrowserExecutionStore } from "../execution/memory-execution-store";
import { sha256Base64Url } from "../execution/sha256";
import { executeWorkerRequest } from "../execution/worker-core";
import { MemoryBrowserIdentityStore } from "../identity/memory-identity-store";
import {
  createRemoteResultMessage,
  createRemoteTaskMessage,
  parseRemoteEnvelope,
  verifyRemoteResultMessage,
} from "../remote/remote-protocol";
import { createFakeBrowserNodeApi } from "../testing/fake-browser-node-api";
import type { FakeBrowserWorker } from "../testing/fake-browser-worker";
import { createFakeWorkerFactory } from "../testing/fake-browser-worker";
import { FakePeerHub } from "../testing/fake-peer-transport";
import { BrowserNodeRuntime } from "./browser-node-runtime";

const CAPABILITIES: BrowserCapabilities = {
  webCrypto: true,
  indexedDb: true,
  opfs: false,
  webRtc: true,
  webWorker: true,
  wasm: false,
};

const LIMITS: BrowserNodeLimits = {
  storageMb: 0,
  bandwidthMbps: 5,
  processingEnabled: true,
  storageEnabled: false,
};

const OWNER = "owner-remote";
const NOW = Date.parse("2026-12-30T12:00:00.000Z");
const WRONG_DIGEST = base64UrlEncode(new Uint8Array(32));

const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
});

async function waitFor(
  predicate: () => boolean,
  message = "condição remota não atingida no prazo",
  timeoutMs = 3_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error(message);
}

function realHandler(request: BrowserWorkerRequest, worker: FakeBrowserWorker): void {
  void executeWorkerRequest(request).then((response) => {
    if (response) worker.respond(response);
  });
}

function createRuntime(options: {
  api: BrowserNodeApi;
  hub: FakePeerHub;
  workerFactory: ReturnType<typeof createFakeWorkerFactory>["factory"];
  policy?: BrowserExecutionPolicy;
  grace?: number;
  visible?: () => boolean;
}) {
  const runtime = new BrowserNodeRuntime({
    api: options.api,
    store: new MemoryBrowserIdentityStore(),
    executionStore: new MemoryBrowserExecutionStore(),
    capabilities: CAPABILITIES,
    now: () => NOW,
    runtimeVersion: "remote-test-1",
    heartbeatIntervalMs: 3_600_000,
    renewWindowMs: 120_000,
    isVisible: options.visible ?? (() => true),
    workerFactory: options.workerFactory,
    executionPolicy: options.policy,
    remoteResponseGraceMs: options.grace,
    transportFactory: options.hub.createFactory(),
    networkPollIntervalMs: 5,
    networkReconnectBaseDelayMs: 10,
    networkMaxReconnectAttempts: 4,
    networkConnectTimeoutMs: 1_000,
  });
  cleanups.push(() => runtime.dispose());
  return runtime;
}

async function setupPair(
  options: {
    onPostA?: (request: BrowserWorkerRequest, worker: FakeBrowserWorker) => void;
    onPostB?: (request: BrowserWorkerRequest, worker: FakeBrowserWorker) => void;
    policyB?: BrowserExecutionPolicy;
    grantB?: boolean;
    grace?: number;
    visibleA?: () => boolean;
    visibleB?: () => boolean;
  } = {},
) {
  const fake = createFakeBrowserNodeApi(() => NOW);
  const hub = new FakePeerHub();
  const harnessA = createFakeWorkerFactory(options.onPostA ?? realHandler);
  const harnessB = createFakeWorkerFactory(options.onPostB ?? realHandler);
  const a = createRuntime({
    api: fake.api,
    hub,
    workerFactory: harnessA.factory,
    grace: options.grace,
    visible: options.visibleA,
  });
  const b = createRuntime({
    api: fake.api,
    hub,
    workerFactory: harnessB.factory,
    policy: options.policyB,
    grace: options.grace,
    visible: options.visibleB,
  });
  await a.bootstrap(OWNER);
  await b.bootstrap(OWNER);
  const snapshotA = await a.activate(OWNER, { displayName: "A", limits: LIMITS });
  const snapshotB = await b.activate(OWNER, { displayName: "B", limits: LIMITS });
  const pair = {
    fake,
    hub,
    a,
    b,
    harnessA,
    harnessB,
    nodeA: snapshotA.nodeId!,
    nodeB: snapshotB.nodeId!,
  };
  await a.connectPeer(pair.nodeB);
  await waitFor(
    () =>
      a.getSnapshot().network.peers.some((peer) => peer.state === "connected") &&
      b
        .getSnapshot()
        .network.peers.some((peer) => peer.peerNodeId === pair.nodeA && peer.state === "connected"),
    "handshake P2P não concluiu",
  );
  if (options.grantB !== false) {
    await b.grantPermission(pair.nodeB, "TASK_EXECUTE", 300);
  }
  return pair;
}

async function signedTaskFrom(
  runtime: BrowserNodeRuntime,
  toNodeId: string,
  fields: {
    taskId: string;
    idempotencyKey: string;
    dataBase64Url: string;
    timeoutMs?: number;
    cpuMs?: number;
  },
): Promise<string> {
  const identity = runtime.getIdentityForTests();
  if (!identity?.nodeId) throw new Error("runtime sem identidade para assinar tarefa");
  return createRemoteTaskMessage({
    privateKey: identity.privateKey,
    taskId: fields.taskId,
    idempotencyKey: fields.idempotencyKey,
    fromNodeId: identity.nodeId,
    toNodeId,
    attempt: 1,
    issuedAt: NOW,
    expiresAt: NOW + 60_000,
    kind: "SHA256_DIGEST",
    dataBase64Url: fields.dataBase64Url,
    timeoutMs: fields.timeoutMs ?? 1_000,
    cpuMs: fields.cpuMs ?? 500,
  });
}

function observeExecutionFrames(runtime: BrowserNodeRuntime, fromNodeId: string): string[] {
  const frames: string[] = [];
  const unsubscribe = runtime.onPeerFrame((from, channel, payload) => {
    if (from === fromNodeId && channel === "execution") frames.push(payload);
  });
  cleanups.push(unsubscribe);
  return frames;
}

describe("BrowserNodeRuntime — etapa G (processamento cooperativo remoto)", () => {
  it("executa SHA256_DIGEST em worker remoto, valida o resultado e contabiliza", async () => {
    const pair = await setupPair();
    const { a, b, nodeB, harnessA, harnessB, fake } = pair;

    const result = await a.submitRemoteTask(nodeB, {
      idempotencyKey: "remoto-1",
      task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
    });
    const expected = await sha256Base64Url(new TextEncoder().encode("hello"));

    expect(result).toMatchObject({
      peerNodeId: nodeB,
      attempt: 1,
      status: "SUCCEEDED",
      errorCode: null,
    });
    expect(result.result).toEqual({
      kind: "SHA256_DIGEST",
      digestBase64Url: expected,
      byteLength: 5,
    });
    expect(harnessB.workers).toHaveLength(1);
    expect(harnessA.workers).toHaveLength(0);
    expect(b.listTasks(OWNER)).toHaveLength(1);
    expect(b.listTasks(OWNER)[0].status).toBe("SUCCEEDED");
    expect(b.getSnapshot().remote).toMatchObject({
      received: 1,
      completed: 1,
      duplicates: 0,
    });
    expect(a.getSnapshot().remote).toMatchObject({
      sent: 1,
      succeeded: 1,
      failed: 0,
      lastErrorCode: null,
    });
    expect(fake.calls.filter((call) => call === "consumePermission")).toHaveLength(1);
  });

  it("duplicata concluída responde pelo cache sem reexecutar nem consumir permissão", async () => {
    const pair = await setupPair();
    const { a, b, nodeA, nodeB, harnessB, fake } = pair;
    const responses = observeExecutionFrames(a, nodeB);
    const expected = await sha256Base64Url(new TextEncoder().encode("hello"));

    const first = await signedTaskFrom(a, nodeB, {
      taskId: "rt_dup_0001",
      idempotencyKey: "idem-dup-1",
      dataBase64Url: "aGVsbG8",
    });
    expect(a.sendPeerFrame(nodeB, "execution", first)).toBe(true);
    await waitFor(() => responses.length === 1);
    await waitFor(() => b.getSnapshot().remote.received === 1);

    const duplicate = await signedTaskFrom(a, nodeB, {
      taskId: "rt_dup_0002",
      idempotencyKey: "idem-dup-1",
      dataBase64Url: "aGVsbG8",
    });
    expect(a.sendPeerFrame(nodeB, "execution", duplicate)).toBe(true);
    await waitFor(() => responses.length === 2);
    await waitFor(() => b.getSnapshot().remote.duplicates === 1);

    expect(harnessB.workers).toHaveLength(1);
    expect(b.listTasks(OWNER)).toHaveLength(1);
    expect(b.listTasks(OWNER)[0].status).toBe("SUCCEEDED");
    expect(b.getSnapshot().remote).toMatchObject({ completed: 1, duplicates: 1 });
    expect(fake.calls.filter((call) => call === "consumePermission")).toHaveLength(1);

    const peerJwk = b.getIdentityForTests()!.publicJwk;
    for (const [index, taskId] of ["rt_dup_0001", "rt_dup_0002"].entries()) {
      const verified = await verifyRemoteResultMessage(parseRemoteEnvelope(responses[index]), {
        peerJwk,
        fromNodeId: nodeB,
        toNodeId: nodeA,
        nowMs: NOW,
      });
      expect(verified).toMatchObject({
        taskId,
        attempt: 1,
        status: "SUCCEEDED",
        result: { kind: "SHA256_DIGEST", digestBase64Url: expected, byteLength: 5 },
        errorCode: null,
      });
    }

    const conflict = await signedTaskFrom(a, nodeB, {
      taskId: "rt_dup_0003",
      idempotencyKey: "idem-dup-1",
      dataBase64Url: "d29ybGQ",
    });
    expect(a.sendPeerFrame(nodeB, "execution", conflict)).toBe(true);
    await waitFor(() => responses.length === 3);
    const conflictResult = await verifyRemoteResultMessage(parseRemoteEnvelope(responses[2]), {
      peerJwk,
      fromNodeId: nodeB,
      toNodeId: nodeA,
      nowMs: NOW,
    });
    expect(conflictResult).toMatchObject({
      taskId: "rt_dup_0003",
      status: "FAILED",
      result: null,
      errorCode: "IDEMPOTENCY_CONFLICT",
    });
    expect(harnessB.workers).toHaveLength(1);
    expect(b.listTasks(OWNER)).toHaveLength(1);
    expect(b.getSnapshot().remote.duplicates).toBe(1);
  });

  it("duplicata em andamento espera o mesmo worker e responde aos dois pedidos", async () => {
    const workers: FakeBrowserWorker[] = [];
    const requests: BrowserWorkerRequest[] = [];
    const pair = await setupPair({
      onPostB: (request, worker) => {
        requests.push(request);
        workers.push(worker);
      },
    });
    const { a, b, nodeA, nodeB, harnessB, fake } = pair;
    const responses = observeExecutionFrames(a, nodeB);

    const first = await signedTaskFrom(a, nodeB, {
      taskId: "rt_run_0001",
      idempotencyKey: "idem-run-1",
      dataBase64Url: "aGVsbG8",
    });
    const duplicate = await signedTaskFrom(a, nodeB, {
      taskId: "rt_run_0002",
      idempotencyKey: "idem-run-1",
      dataBase64Url: "aGVsbG8",
    });
    expect(a.sendPeerFrame(nodeB, "execution", first)).toBe(true);
    expect(a.sendPeerFrame(nodeB, "execution", duplicate)).toBe(true);
    await waitFor(() => workers.length === 1 && b.getSnapshot().remote.received === 2);
    await waitFor(() => b.getSnapshot().remote.duplicates === 1);
    expect(harnessB.workers).toHaveLength(1);
    expect(responses).toHaveLength(0);

    realHandler(requests[0], workers[0]);
    await waitFor(() => responses.length === 2);
    const peerJwk = b.getIdentityForTests()!.publicJwk;
    const verified = await Promise.all(
      responses.map((raw) =>
        verifyRemoteResultMessage(parseRemoteEnvelope(raw), {
          peerJwk,
          fromNodeId: nodeB,
          toNodeId: nodeA,
          nowMs: NOW,
        }),
      ),
    );
    expect(verified.map((item) => item.taskId).sort()).toEqual(["rt_run_0001", "rt_run_0002"]);
    expect(verified.every((item) => item.status === "SUCCEEDED")).toBe(true);
    expect(harnessB.workers).toHaveLength(1);
    expect(b.getSnapshot().remote.completed).toBe(1);
    expect(fake.calls.filter((call) => call === "consumePermission")).toHaveLength(1);
  });

  it("resultado inválido do worker vira falha assinada e não expõe digest falso", async () => {
    const pair = await setupPair({
      onPostB: (request, worker) => {
        worker.respond({
          protocol: 1,
          type: "result",
          jobId: request.jobId,
          result: {
            kind: "SHA256_DIGEST",
            digestBase64Url: WRONG_DIGEST,
            byteLength: 5,
          },
        });
      },
    });
    const { a, b, nodeB, harnessB } = pair;

    const result = await a.submitRemoteTask(nodeB, {
      idempotencyKey: "idem-resultado-invalido",
      task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
    });

    expect(result).toMatchObject({
      status: "FAILED",
      result: null,
      errorCode: "RESULT_INVALID",
    });
    expect(harnessB.workers).toHaveLength(1);
    expect(b.getSnapshot().remote).toMatchObject({ completed: 0 });
    expect(a.getSnapshot().remote).toMatchObject({
      sent: 1,
      succeeded: 0,
      failed: 1,
      lastErrorCode: "RESULT_INVALID",
    });
  });

  it("resultado forjado com assinatura válida do par e digest errado é rejeitado", async () => {
    const pair = await setupPair({
      onPostB: () => undefined,
      grace: 200,
    });
    const { a, b, nodeA, nodeB, harnessB } = pair;
    const pending = a.submitRemoteTask(nodeB, {
      taskId: "rt_forjado_1",
      idempotencyKey: "idem-forjado",
      task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
      timeoutMs: 5_000,
    });
    await waitFor(() => harnessB.workers.length === 1);
    const bIdentity = b.getIdentityForTests()!;
    const forged = await createRemoteResultMessage({
      privateKey: bIdentity.privateKey,
      taskId: "rt_forjado_1",
      fromNodeId: nodeB,
      toNodeId: nodeA,
      attempt: 1,
      issuedAt: NOW,
      expiresAt: NOW + 30_000,
      status: "SUCCEEDED",
      result: {
        kind: "SHA256_DIGEST",
        digestBase64Url: WRONG_DIGEST,
        byteLength: 5,
      },
      errorCode: null,
    });
    expect(b.sendPeerFrame(nodeA, "execution", forged)).toBe(true);

    await expect(pending).rejects.toMatchObject({ code: "REMOTE_RESULT_INVALID" });
    expect(a.getSnapshot().remote).toMatchObject({
      sent: 1,
      succeeded: 0,
      failed: 1,
      lastErrorCode: "REMOTE_RESULT_INVALID",
    });
  });

  it("cancelamento remoto encerra o worker do par e devolve CANCELLED", async () => {
    const pair = await setupPair({ onPostB: () => undefined });
    const { a, b, nodeB, harnessB } = pair;
    const pending = a.submitRemoteTask(nodeB, {
      taskId: "rt_cancel_1",
      idempotencyKey: "idem-cancel",
      task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
      timeoutMs: 5_000,
    });
    await waitFor(() => harnessB.workers.length === 1);
    await waitFor(() => b.listTasks(OWNER).some((job) => job.status === "RUNNING"));

    expect(a.cancelRemoteTask("rt_cancel_1")).toBe(true);
    const result = await pending;

    expect(result).toMatchObject({
      taskId: "rt_cancel_1",
      status: "CANCELLED",
      result: null,
      errorCode: "TASK_CANCELLED",
    });
    expect(harnessB.workers[0].terminateCount).toBe(1);
    expect(b.listTasks(OWNER)[0].status).toBe("CANCELLED");
    expect(b.getSnapshot().remote).toMatchObject({ completed: 0 });
    expect(a.cancelRemoteTask("rt_cancel_1")).toBe(false);
  });

  it("timeout do worker remoto devolve TIMED_OUT e encerra o worker", async () => {
    const pair = await setupPair({ onPostB: () => undefined });
    const { a, b, nodeB, harnessB } = pair;

    const result = await a.submitRemoteTask(nodeB, {
      idempotencyKey: "idem-timeout-worker",
      task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
      timeoutMs: 30,
    });

    expect(result).toMatchObject({
      status: "TIMED_OUT",
      result: null,
      errorCode: "TASK_TIMEOUT",
    });
    expect(harnessB.workers).toHaveLength(1);
    expect(harnessB.workers[0].terminateCount).toBe(1);
    expect(b.listTasks(OWNER)[0].status).toBe("TIMED_OUT");
    expect(b.getSnapshot().remote).toMatchObject({ completed: 0 });
    expect(a.getSnapshot().remote).toMatchObject({ failed: 1, lastErrorCode: "TASK_TIMEOUT" });
  });

  it("limites do receptor são respeitados e falham assinado sem executar", async () => {
    const pair = await setupPair({
      policyB: { ...DEFAULT_EXECUTION_POLICY, maxInputBytes: 4 },
    });
    const { a, b, nodeB, harnessB, fake } = pair;

    const result = await a.submitRemoteTask(nodeB, {
      idempotencyKey: "idem-grande",
      task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
    });

    expect(result).toMatchObject({
      status: "FAILED",
      result: null,
      errorCode: "TASK_TOO_LARGE",
    });
    expect(harnessB.workers).toHaveLength(0);
    expect(b.listTasks(OWNER)).toHaveLength(0);
    expect(fake.calls.filter((call) => call === "consumePermission")).toHaveLength(0);
  });

  it("sem permissão TASK_EXECUTE no par a tarefa falha assinada e não executa", async () => {
    const pair = await setupPair({ grantB: false });
    const { a, b, nodeB, harnessB } = pair;

    const result = await a.submitRemoteTask(nodeB, {
      idempotencyKey: "idem-sem-permissao",
      task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
    });

    expect(result).toMatchObject({
      status: "FAILED",
      result: null,
      errorCode: "BROWSER_PERMISSION_REQUIRED",
    });
    expect(harnessB.workers).toHaveLength(0);
    expect(b.listTasks(OWNER)).toHaveLength(0);
    expect(b.getSnapshot().remote.lastErrorCode).toBe("BROWSER_PERMISSION_REQUIRED");
  });

  it("rejeita molduras adulteradas, expiradas e tipo fora da allowlist sem executar", async () => {
    const pair = await setupPair();
    const { a, b, nodeB, harnessB } = pair;

    expect(a.sendPeerFrame(nodeB, "execution", "nao-e-json")).toBe(true);
    await waitFor(() => b.getSnapshot().remote.lastErrorCode === "REMOTE_MESSAGE_INVALID");

    const validRaw = await signedTaskFrom(a, nodeB, {
      taskId: "rt_valido_1",
      idempotencyKey: "idem-valido-1",
      dataBase64Url: "aGVsbG8",
    });
    const parsed = JSON.parse(validRaw) as Record<string, unknown>;
    const tampered = {
      ...parsed,
      signature: `${String(parsed.signature)[0] === "A" ? "B" : "A"}${String(parsed.signature).slice(1)}`,
    };
    expect(a.sendPeerFrame(nodeB, "execution", JSON.stringify(tampered))).toBe(true);
    await waitFor(() => b.getSnapshot().remote.lastErrorCode === "REMOTE_SIGNATURE_INVALID");

    const identity = a.getIdentityForTests()!;
    const expired = await createRemoteTaskMessage({
      privateKey: identity.privateKey,
      taskId: "rt_expirado_1",
      idempotencyKey: "idem-expirado",
      fromNodeId: identity.nodeId!,
      toNodeId: nodeB,
      attempt: 1,
      issuedAt: NOW - 60_000,
      expiresAt: NOW - 30_000,
      kind: "SHA256_DIGEST",
      dataBase64Url: "aGVsbG8",
      timeoutMs: 1_000,
      cpuMs: 500,
    });
    expect(a.sendPeerFrame(nodeB, "execution", expired)).toBe(true);
    await waitFor(() => b.getSnapshot().remote.lastErrorCode === "REMOTE_MESSAGE_EXPIRED");

    const unsupported = {
      ...parsed,
      task: { kind: "EVAL_JS", payload: { dataBase64Url: "aGVsbG8" } },
    };
    expect(a.sendPeerFrame(nodeB, "execution", JSON.stringify(unsupported))).toBe(true);
    await waitFor(() => b.getSnapshot().remote.lastErrorCode === "TASK_KIND_UNSUPPORTED");

    const wrongTarget = await createRemoteTaskMessage({
      privateKey: identity.privateKey,
      taskId: "rt_outro_1",
      idempotencyKey: "idem-outro",
      fromNodeId: identity.nodeId!,
      toNodeId: "node_que_nao_e_o_b",
      attempt: 1,
      issuedAt: NOW,
      expiresAt: NOW + 30_000,
      kind: "SHA256_DIGEST",
      dataBase64Url: "aGVsbG8",
      timeoutMs: 1_000,
      cpuMs: 500,
    });
    expect(a.sendPeerFrame(nodeB, "execution", wrongTarget)).toBe(true);
    await waitFor(() => b.getSnapshot().remote.lastErrorCode === "REMOTE_MESSAGE_INVALID");

    expect(harnessB.workers).toHaveLength(0);
    expect(b.listTasks(OWNER)).toHaveLength(0);
    expect(b.getSnapshot().remote).toMatchObject({
      received: 0,
      completed: 0,
      duplicates: 0,
    });

    const result = await a.submitRemoteTask(nodeB, {
      idempotencyKey: "idem-depois",
      task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
    });
    expect(result.status).toBe("SUCCEEDED");
    expect(harnessB.workers).toHaveLength(1);
  });

  it("aba oculta não envia nem processa tarefa remota (sem worker e sem consumo)", async () => {
    let visibleA = true;
    let visibleB = true;
    const pair = await setupPair({
      visibleA: () => visibleA,
      visibleB: () => visibleB,
      grace: 20,
    });
    const { a, b, nodeB, harnessB, fake } = pair;

    visibleA = false;
    await expect(
      a.submitRemoteTask(nodeB, {
        idempotencyKey: "idem-oculta-a",
        task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
      }),
    ).rejects.toMatchObject({ code: "NETWORK_INACTIVE" });
    visibleA = true;

    visibleB = false;
    await expect(
      a.submitRemoteTask(nodeB, {
        taskId: "rt_oculta_b",
        idempotencyKey: "idem-oculta-b",
        task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
        timeoutMs: 10,
      }),
    ).rejects.toMatchObject({ code: "REMOTE_TASK_TIMEOUT" });
    expect(harnessB.workers).toHaveLength(0);
    expect(b.listTasks(OWNER)).toHaveLength(0);
    expect(b.getSnapshot().remote.received).toBe(0);
    expect(fake.calls.filter((call) => call === "consumePermission")).toHaveLength(0);
    visibleB = true;
  });

  it("suspender o runtime com tarefa remota pendente rejeita com NETWORK_INACTIVE", async () => {
    const pair = await setupPair({ onPostB: () => undefined });
    const { a, b, nodeB, harnessB } = pair;
    const pending = a.submitRemoteTask(nodeB, {
      taskId: "rt_suspende_1",
      idempotencyKey: "idem-suspende",
      task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
      timeoutMs: 5_000,
    });
    await waitFor(() => harnessB.workers.length === 1);

    a.suspend();

    await expect(pending).rejects.toMatchObject({ code: "NETWORK_INACTIVE" });
    expect(a.getSnapshot().remote).toMatchObject({
      sent: 1,
      succeeded: 0,
      failed: 1,
      lastErrorCode: "NETWORK_INACTIVE",
    });
    expect(a.getSnapshot().network.active).toBe(false);
    expect(b.getSnapshot().phase).toBe("active");
  });
});
