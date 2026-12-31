import { afterEach, describe, expect, it } from "vitest";

import { DEFAULT_EXECUTION_POLICY } from "../execution/execution-policy";
import { generateDeviceKey } from "../identity/device-key";
import {
  parseRemoteEnvelope,
  verifyRemoteCancelMessage,
  verifyRemoteTaskMessage,
} from "./remote-protocol";
import { RemoteTaskCoordinator } from "./remote-task-coordinator";

const NOW = Date.parse("2026-12-30T12:00:00.000Z");
const LOCAL_ID = "node-local";
const PEER_ID = "node-peer";
const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
});

async function waitFor(check: () => boolean, timeoutMs = 1_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  throw new Error("condição não atendida no teste do coordenador");
}

async function setup() {
  const local = await generateDeviceKey();
  const peer = await generateDeviceKey();
  const frames: Array<{ to: string; channel: string; payload: string }> = [];
  let enqueued = 0;
  const coordinator = new RemoteTaskCoordinator({
    now: () => NOW,
    policy: DEFAULT_EXECUTION_POLICY,
    getLocalIdentity: () => ({
      nodeId: LOCAL_ID,
      privateKey: local.privateKey,
      publicJwk: local.publicJwk,
      thumbprint: local.thumbprint,
    }),
    getPeerPublicJwk: (nodeId) => (nodeId === PEER_ID ? peer.publicJwk : null),
    sendFrame: (to, channel, payload) => {
      frames.push({ to, channel, payload });
      return true;
    },
    enqueueIncoming: async () => {
      enqueued += 1;
      throw new Error("não deveria enfileirar no teste");
    },
    cancelIncoming: async () => undefined,
    listJobs: () => [],
    responseGraceMs: 5,
  });
  cleanups.push(() => coordinator.dispose());
  return { coordinator, local, peer, frames, enqueued: () => enqueued };
}

describe("RemoteTaskCoordinator — etapa G", () => {
  it("rejeita pedido remoto sem sessão P2P conectada e com taskId repetido", async () => {
    const { coordinator } = await setup();
    await expect(
      coordinator.submit("node-sumido", {
        idempotencyKey: "idem-x",
        task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
      }),
    ).rejects.toMatchObject({ code: "PEER_NOT_CONNECTED" });

    await expect(
      coordinator.submit(PEER_ID, {
        taskId: "rt_1",
        idempotencyKey: "idem-y",
        task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
        timeoutMs: 10,
      }),
    ).rejects.toMatchObject({ code: "REMOTE_MESSAGE_INVALID" });
  });

  it("aplica limites locais antes de enviar e recusa taskId pendente duplicado", async () => {
    const { coordinator, frames } = await setup();
    await expect(
      coordinator.submit(PEER_ID, {
        idempotencyKey: "idem-limite",
        task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
        timeoutMs: DEFAULT_EXECUTION_POLICY.maxTimeoutMs + 1,
      }),
    ).rejects.toMatchObject({ code: "TASK_LIMITS_INVALID" });
    expect(frames).toHaveLength(0);

    const first = coordinator.submit(PEER_ID, {
      taskId: "rt_pending_1",
      idempotencyKey: "idem-pending",
      task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
      timeoutMs: 10,
    });
    const second = coordinator.submit(PEER_ID, {
      taskId: "rt_pending_1",
      idempotencyKey: "idem-pending",
      task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
      timeoutMs: 10,
    });
    await expect(second).rejects.toMatchObject({ code: "REMOTE_TASK_DUPLICATE" });
    await expect(first).rejects.toMatchObject({ code: "REMOTE_TASK_TIMEOUT" });
  });

  it("sem resposta rejeita por timeout, marca falha e envia CANCEL assinado ao par", async () => {
    const { coordinator, local, frames } = await setup();
    const pending = coordinator.submit(PEER_ID, {
      taskId: "rt_timeout_1",
      idempotencyKey: "idem-timeout",
      task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8" } },
      timeoutMs: 10,
    });
    await expect(pending).rejects.toMatchObject({ code: "REMOTE_TASK_TIMEOUT" });
    await waitFor(() => frames.length === 2);

    const task = await verifyRemoteTaskMessage(parseRemoteEnvelope(frames[0].payload), {
      peerJwk: local.publicJwk,
      fromNodeId: LOCAL_ID,
      toNodeId: PEER_ID,
      nowMs: NOW,
    });
    expect(frames[0]).toMatchObject({ to: PEER_ID, channel: "execution" });
    expect(task.taskId).toBe("rt_timeout_1");
    expect(task.idempotencyKey).toBe("idem-timeout");

    const cancel = await verifyRemoteCancelMessage(parseRemoteEnvelope(frames[1].payload), {
      peerJwk: local.publicJwk,
      fromNodeId: LOCAL_ID,
      toNodeId: PEER_ID,
      nowMs: NOW,
    });
    expect(cancel.taskId).toBe("rt_timeout_1");
    expect(coordinator.getSnapshot()).toMatchObject({
      sent: 1,
      succeeded: 0,
      failed: 1,
      lastErrorCode: "REMOTE_TASK_TIMEOUT",
    });
  });
});
