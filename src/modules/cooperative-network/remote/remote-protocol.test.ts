import { describe, expect, it } from "vitest";

import { generateDeviceKey } from "../identity/device-key";
import { CooperativeNetworkError } from "../runtime/cooperative-error";
import {
  REMOTE_TASK_PROTOCOL,
  createRemoteCancelMessage,
  createRemoteResultMessage,
  createRemoteTaskMessage,
  parseRemoteEnvelope,
  verifyRemoteCancelMessage,
  verifyRemoteResultMessage,
  verifyRemoteTaskMessage,
} from "./remote-protocol";
import { validateRemoteSuccessResult } from "./remote-result-check";

const NOW = Date.parse("2026-12-30T12:00:00.000Z");
const PAYLOAD = { dataBase64Url: "aGVsbG8" };
const DIGEST = "LPJNul-wow4m6DsqxbninhsWHlwfp0JecwQzYpOLmCQ";

async function keys() {
  const from = await generateDeviceKey();
  const to = await generateDeviceKey();
  return { from, to };
}

async function taskMessage(input: {
  privateKey: CryptoKey;
  fromNodeId: string;
  toNodeId: string;
  now?: number;
  expiresAt?: number;
}) {
  const issuedAt = input.now ?? NOW;
  return createRemoteTaskMessage({
    privateKey: input.privateKey,
    taskId: "rt_task_0001",
    idempotencyKey: "idem-1",
    fromNodeId: input.fromNodeId,
    toNodeId: input.toNodeId,
    attempt: 1,
    issuedAt,
    expiresAt: input.expiresAt ?? issuedAt + 30_000,
    kind: "SHA256_DIGEST",
    dataBase64Url: PAYLOAD.dataBase64Url,
    timeoutMs: 1_000,
    cpuMs: 500,
  });
}

function errorCodeOf(action: () => unknown): string | null {
  try {
    action();
    return null;
  } catch (error) {
    return error instanceof CooperativeNetworkError ? error.code : null;
  }
}

describe("protocolo remoto da etapa G", () => {
  it("assina e verifica TASK, RESULT e CANCEL com P-256 amarrados aos dois nós", async () => {
    const { from, to } = await keys();
    const taskRaw = await taskMessage({
      privateKey: from.privateKey,
      fromNodeId: "node-a",
      toNodeId: "node-b",
    });
    const taskRecord = parseRemoteEnvelope(taskRaw);
    const task = await verifyRemoteTaskMessage(taskRecord, {
      peerJwk: from.publicJwk,
      fromNodeId: "node-a",
      toNodeId: "node-b",
      nowMs: NOW,
    });
    expect(task).toMatchObject({
      taskId: "rt_task_0001",
      idempotencyKey: "idem-1",
      kind: "SHA256_DIGEST",
      timeoutMs: 1_000,
      cpuMs: 500,
      attempt: 1,
    });

    const resultRaw = await createRemoteResultMessage({
      privateKey: to.privateKey,
      taskId: task.taskId,
      fromNodeId: "node-b",
      toNodeId: "node-a",
      attempt: 1,
      issuedAt: NOW,
      expiresAt: NOW + 30_000,
      status: "SUCCEEDED",
      result: { kind: "SHA256_DIGEST", digestBase64Url: DIGEST, byteLength: 5 },
      errorCode: null,
    });
    const result = await verifyRemoteResultMessage(parseRemoteEnvelope(resultRaw), {
      peerJwk: to.publicJwk,
      fromNodeId: "node-b",
      toNodeId: "node-a",
      nowMs: NOW,
    });
    expect(result.status).toBe("SUCCEEDED");
    expect(result.result?.digestBase64Url).toBe(DIGEST);
    expect(
      validateRemoteSuccessResult({
        kind: "SHA256_DIGEST",
        result: result.result,
        expectedDigestBase64Url: DIGEST,
        expectedByteLength: 5,
      }),
    ).toEqual({ kind: "SHA256_DIGEST", digestBase64Url: DIGEST, byteLength: 5 });

    const cancelRaw = await createRemoteCancelMessage({
      privateKey: from.privateKey,
      taskId: task.taskId,
      fromNodeId: "node-a",
      toNodeId: "node-b",
      issuedAt: NOW,
      expiresAt: NOW + 30_000,
    });
    const cancel = await verifyRemoteCancelMessage(parseRemoteEnvelope(cancelRaw), {
      peerJwk: from.publicJwk,
      fromNodeId: "node-a",
      toNodeId: "node-b",
      nowMs: NOW,
    });
    expect(cancel.taskId).toBe("rt_task_0001");
  });

  it("recusa assinatura adulterada, remetente trocado, prazo expirado e relógio futuro", async () => {
    const { from } = await keys();
    const raw = await taskMessage({
      privateKey: from.privateKey,
      fromNodeId: "node-a",
      toNodeId: "node-b",
    });
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const tamperedSignature = {
      ...parsed,
      signature: `${String(parsed.signature)[0] === "A" ? "B" : "A"}${String(parsed.signature).slice(1)}`,
    };
    await expect(
      verifyRemoteTaskMessage(tamperedSignature, {
        peerJwk: from.publicJwk,
        fromNodeId: "node-a",
        toNodeId: "node-b",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "REMOTE_SIGNATURE_INVALID" });

    const tamperedPayload = {
      ...parsed,
      task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "d29ybGQ" } },
    };
    await expect(
      verifyRemoteTaskMessage(tamperedPayload, {
        peerJwk: from.publicJwk,
        fromNodeId: "node-a",
        toNodeId: "node-b",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "REMOTE_SIGNATURE_INVALID" });

    await expect(
      verifyRemoteTaskMessage(parsed, {
        peerJwk: from.publicJwk,
        fromNodeId: "node-b",
        toNodeId: "node-a",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "REMOTE_MESSAGE_INVALID" });

    await expect(
      verifyRemoteTaskMessage(parsed, {
        peerJwk: from.publicJwk,
        fromNodeId: "node-a",
        toNodeId: "node-b",
        nowMs: NOW + 60_000,
      }),
    ).rejects.toMatchObject({ code: "REMOTE_MESSAGE_EXPIRED" });

    const futureRaw = await taskMessage({
      privateKey: from.privateKey,
      fromNodeId: "node-a",
      toNodeId: "node-b",
      now: NOW + 300_000,
      expiresAt: NOW + 330_000,
    });
    await expect(
      verifyRemoteTaskMessage(parseRemoteEnvelope(futureRaw), {
        peerJwk: from.publicJwk,
        fromNodeId: "node-a",
        toNodeId: "node-b",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "REMOTE_MESSAGE_INVALID" });
  });

  it("rejeita tipo fora da allowlist, campos extras, payload inválido e moldura grande", async () => {
    const { from } = await keys();
    const raw = await taskMessage({
      privateKey: from.privateKey,
      fromNodeId: "node-a",
      toNodeId: "node-b",
    });
    const parsed = JSON.parse(raw) as Record<string, unknown>;

    const withEval = {
      ...parsed,
      task: { kind: "EVAL_JS", payload: PAYLOAD },
    };
    await expect(
      verifyRemoteTaskMessage(withEval, {
        peerJwk: from.publicJwk,
        fromNodeId: "node-a",
        toNodeId: "node-b",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "TASK_KIND_UNSUPPORTED" });

    const withExtraField = { ...parsed, code: "alert(1)" };
    await expect(
      verifyRemoteTaskMessage(withExtraField, {
        peerJwk: from.publicJwk,
        fromNodeId: "node-a",
        toNodeId: "node-b",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "REMOTE_MESSAGE_INVALID" });

    const withExtraPayload = {
      ...parsed,
      task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "aGVsbG8", script: "x" } },
    };
    await expect(
      verifyRemoteTaskMessage(withExtraPayload, {
        peerJwk: from.publicJwk,
        fromNodeId: "node-a",
        toNodeId: "node-b",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "TASK_PAYLOAD_INVALID" });

    expect(errorCodeOf(() => parseRemoteEnvelope("x".repeat(70_000)))).toBe(
      "REMOTE_MESSAGE_INVALID",
    );
    expect(
      errorCodeOf(() =>
        parseRemoteEnvelope(
          JSON.stringify({ v: 1, protocol: REMOTE_TASK_PROTOCOL, type: "EXEC", taskId: "rt_1" }),
        ),
      ),
    ).toBe("REMOTE_MESSAGE_INVALID");
  });

  it("resultado forjado com digest ou tamanho errados é rejeitado na validação independente", () => {
    const wrongDigest = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
    expect(
      errorCodeOf(() =>
        validateRemoteSuccessResult({
          kind: "SHA256_DIGEST",
          result: { kind: "SHA256_DIGEST", digestBase64Url: wrongDigest, byteLength: 5 },
          expectedDigestBase64Url: DIGEST,
          expectedByteLength: 5,
        }),
      ),
    ).toBe("REMOTE_RESULT_INVALID");
    expect(
      errorCodeOf(() =>
        validateRemoteSuccessResult({
          kind: "SHA256_DIGEST",
          result: { kind: "SHA256_DIGEST", digestBase64Url: DIGEST, byteLength: 4 },
          expectedDigestBase64Url: DIGEST,
          expectedByteLength: 5,
        }),
      ),
    ).toBe("REMOTE_RESULT_INVALID");
    expect(
      errorCodeOf(() =>
        validateRemoteSuccessResult({
          kind: "SHA256_DIGEST",
          result: null,
          expectedDigestBase64Url: DIGEST,
          expectedByteLength: 5,
        }),
      ),
    ).toBe("REMOTE_RESULT_INVALID");
  });

  it("resultado remoto recusa sucesso sem resultado e falha com resultado", async () => {
    const { to } = await keys();
    const base = {
      privateKey: to.privateKey,
      taskId: "rt_task_0001",
      fromNodeId: "node-b",
      toNodeId: "node-a",
      attempt: 1,
      issuedAt: NOW,
      expiresAt: NOW + 30_000,
    };
    const successWithoutResult = await createRemoteResultMessage({
      ...base,
      status: "SUCCEEDED",
      result: null,
      errorCode: null,
    });
    await expect(
      verifyRemoteResultMessage(parseRemoteEnvelope(successWithoutResult), {
        peerJwk: to.publicJwk,
        fromNodeId: "node-b",
        toNodeId: "node-a",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "REMOTE_MESSAGE_INVALID" });

    const failureWithResult = await createRemoteResultMessage({
      ...base,
      status: "FAILED",
      result: { kind: "SHA256_DIGEST", digestBase64Url: DIGEST, byteLength: 5 },
      errorCode: "TASK_FAILED",
    });
    await expect(
      verifyRemoteResultMessage(parseRemoteEnvelope(failureWithResult), {
        peerJwk: to.publicJwk,
        fromNodeId: "node-b",
        toNodeId: "node-a",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "REMOTE_MESSAGE_INVALID" });
  });
});
