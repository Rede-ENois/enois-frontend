import { describe, expect, it } from "vitest";

import { base64UrlDecode, base64UrlEncode } from "../encoding/base64url";
import { CooperativeNetworkError } from "../runtime/cooperative-error";
import { DEFAULT_EXECUTION_POLICY } from "./execution-policy";
import {
  decodeTaskPayload,
  validateTaskEnvelope,
  validateTaskResult,
  validateWorkerRequest,
  validateWorkerResponse,
} from "./task-contract";

const EMPTY_DIGEST = "47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU";
const ENVELOPE = {
  idempotencyKey: "task-1",
  task: { kind: "SHA256_DIGEST" as const, payload: { dataBase64Url: "" } },
  timeoutMs: 1_000,
  cpuMs: 500,
};
const REQUEST = {
  protocol: 1 as const,
  type: "execute" as const,
  jobId: "job_1",
  kind: "SHA256_DIGEST" as const,
  payload: { dataBase64Url: "" },
  cpuMs: 500,
};

function expectCode(action: () => unknown, code: string): void {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(CooperativeNetworkError);
    expect((error as CooperativeNetworkError).code).toBe(code);
    return;
  }
  throw new Error(`esperava erro ${code}`);
}

describe("contrato de payload de tarefa", () => {
  it("decodifica base64url canônico e mede os bytes reais", () => {
    const encoded = base64UrlEncode(new TextEncoder().encode("abc"));
    const decoded = decodeTaskPayload({ dataBase64Url: encoded });
    expect(decoded.payloadBytes).toBe(3);
    expect(decoded.bytes).toEqual(new Uint8Array([97, 98, 99]));
    expect(base64UrlDecode(encoded)).toEqual(decoded.bytes);
  });

  it("recusa payload que não é base64url canônico sem padding", () => {
    expectCode(() => decodeTaskPayload({ dataBase64Url: "YQ==" }), "TASK_PAYLOAD_INVALID");
    expectCode(() => decodeTaskPayload({ dataBase64Url: "A" }), "TASK_PAYLOAD_INVALID");
    expectCode(() => decodeTaskPayload({ dataBase64Url: "AB" }), "TASK_PAYLOAD_INVALID");
    expectCode(() => decodeTaskPayload({ dataBase64Url: "a+b/" }), "TASK_PAYLOAD_INVALID");
    expectCode(() => decodeTaskPayload({ dataBase64Url: 42 }), "TASK_PAYLOAD_INVALID");
  });

  it("recusa código arbitrário ou campos extras no payload e no envelope", () => {
    expectCode(
      () => decodeTaskPayload({ dataBase64Url: "", code: "alert(1)" }),
      "TASK_PAYLOAD_INVALID",
    );
    expectCode(
      () => decodeTaskPayload({ dataBase64Url: "", script: "fetch('https://x')" }),
      "TASK_PAYLOAD_INVALID",
    );
    expectCode(
      () => validateTaskEnvelope({ ...ENVELOPE, script: "eval('1')" }, DEFAULT_EXECUTION_POLICY),
      "TASK_PAYLOAD_INVALID",
    );
    expectCode(
      () =>
        validateTaskEnvelope(
          { ...ENVELOPE, task: { ...ENVELOPE.task, function: "x" } },
          DEFAULT_EXECUTION_POLICY,
        ),
      "TASK_PAYLOAD_INVALID",
    );
  });

  it("aceita apenas o tipo da allowlist e normaliza limites dentro do teto", () => {
    expect(validateTaskEnvelope(ENVELOPE, DEFAULT_EXECUTION_POLICY)).toEqual({
      idempotencyKey: "task-1",
      kind: "SHA256_DIGEST",
      payload: { dataBase64Url: "" },
      payloadBytes: 0,
      timeoutMs: 1_000,
      cpuMs: 500,
    });
    expectCode(
      () =>
        validateTaskEnvelope(
          { ...ENVELOPE, task: { kind: "EVAL", payload: { dataBase64Url: "" } } },
          DEFAULT_EXECUTION_POLICY,
        ),
      "TASK_KIND_UNSUPPORTED",
    );
    expectCode(
      () =>
        validateTaskEnvelope(
          { ...ENVELOPE, idempotencyKey: "com espaço" },
          DEFAULT_EXECUTION_POLICY,
        ),
      "IDEMPOTENCY_KEY_INVALID",
    );
    expectCode(
      () =>
        validateTaskEnvelope(
          { ...ENVELOPE, idempotencyKey: "x".repeat(129) },
          DEFAULT_EXECUTION_POLICY,
        ),
      "IDEMPOTENCY_KEY_INVALID",
    );
  });

  it("recusa payload maior que o teto e timeout/CPU fora do intervalo ou acima do timeout", () => {
    const policy = { ...DEFAULT_EXECUTION_POLICY, maxInputBytes: 2 };
    expectCode(
      () =>
        validateTaskEnvelope(
          {
            idempotencyKey: "k",
            task: { kind: "SHA256_DIGEST", payload: { dataBase64Url: "YWJj" } },
          },
          policy,
        ),
      "TASK_TOO_LARGE",
    );
    expectCode(
      () => validateTaskEnvelope({ ...ENVELOPE, timeoutMs: 9 }, DEFAULT_EXECUTION_POLICY),
      "TASK_LIMITS_INVALID",
    );
    expectCode(
      () =>
        validateTaskEnvelope(
          { ...ENVELOPE, timeoutMs: DEFAULT_EXECUTION_POLICY.maxTimeoutMs + 1 },
          DEFAULT_EXECUTION_POLICY,
        ),
      "TASK_LIMITS_INVALID",
    );
    expectCode(
      () =>
        validateTaskEnvelope({ ...ENVELOPE, timeoutMs: 100, cpuMs: 101 }, DEFAULT_EXECUTION_POLICY),
      "TASK_LIMITS_INVALID",
    );
    expectCode(
      () =>
        validateTaskEnvelope(
          { ...ENVELOPE, timeoutMs: 30_000, cpuMs: DEFAULT_EXECUTION_POLICY.maxCpuMs + 1 },
          DEFAULT_EXECUTION_POLICY,
        ),
      "TASK_LIMITS_INVALID",
    );
  });
});

describe("contrato de mensagens do worker", () => {
  it("valida pedido estrito e resultado SHA-256", () => {
    expect(validateWorkerRequest(REQUEST)).toEqual(REQUEST);
    expect(
      validateTaskResult("SHA256_DIGEST", {
        kind: "SHA256_DIGEST",
        digestBase64Url: EMPTY_DIGEST,
        byteLength: 0,
      }),
    ).toEqual({
      kind: "SHA256_DIGEST",
      digestBase64Url: EMPTY_DIGEST,
      byteLength: 0,
    });
  });

  it("recusa tipo fora da allowlist, campo extra, jobId inválido e CPU fora do teto", () => {
    expectCode(() => validateWorkerRequest({ ...REQUEST, kind: "EVAL" }), "TASK_KIND_UNSUPPORTED");
    expectCode(
      () => validateWorkerRequest({ ...REQUEST, source: "console.log(1)" }),
      "TASK_PAYLOAD_INVALID",
    );
    expectCode(
      () => validateWorkerRequest({ ...REQUEST, jobId: "id com espaço" }),
      "TASK_PAYLOAD_INVALID",
    );
    expectCode(
      () => validateWorkerRequest({ ...REQUEST, cpuMs: DEFAULT_EXECUTION_POLICY.maxCpuMs + 1 }),
      "TASK_PAYLOAD_INVALID",
    );
    expectCode(() => validateWorkerRequest({ ...REQUEST, protocol: 2 }), "TASK_PAYLOAD_INVALID");
    expectCode(
      () => validateWorkerRequest({ ...REQUEST, payload: { dataBase64Url: "", extra: 1 } }),
      "TASK_PAYLOAD_INVALID",
    );
  });

  it("recusa resultado fora do formato (kind, digest, bytes, campos extras)", () => {
    const valid = {
      kind: "SHA256_DIGEST",
      digestBase64Url: EMPTY_DIGEST,
      byteLength: 0,
    };
    expectCode(
      () => validateTaskResult("SHA256_DIGEST", { ...valid, kind: "EVAL" }),
      "RESULT_INVALID",
    );
    expectCode(
      () => validateTaskResult("SHA256_DIGEST", { ...valid, digestBase64Url: "curto" }),
      "RESULT_INVALID",
    );
    expectCode(
      () => validateTaskResult("SHA256_DIGEST", { ...valid, byteLength: -1 }),
      "RESULT_INVALID",
    );
    expectCode(
      () => validateTaskResult("SHA256_DIGEST", { ...valid, code: "eval" }),
      "RESULT_INVALID",
    );
  });

  it("valida resposta contra o pedido e recusa jobId, protocolo ou erro desconhecido", () => {
    const ok = {
      protocol: 1,
      type: "result",
      jobId: "job_1",
      result: { kind: "SHA256_DIGEST", digestBase64Url: EMPTY_DIGEST, byteLength: 0 },
    };
    expect(validateWorkerResponse(ok, REQUEST)).toMatchObject({ type: "result", jobId: "job_1" });
    expect(
      validateWorkerResponse(
        { protocol: 1, type: "error", jobId: "job_1", code: "CPU_LIMIT" },
        REQUEST,
      ),
    ).toMatchObject({ type: "error", code: "CPU_LIMIT" });
    expectCode(() => validateWorkerResponse({ ...ok, jobId: "job_2" }, REQUEST), "WORKER_ERROR");
    expectCode(() => validateWorkerResponse({ ...ok, protocol: 2 }, REQUEST), "WORKER_ERROR");
    expectCode(
      () =>
        validateWorkerResponse(
          { protocol: 1, type: "error", jobId: "job_1", code: "EVAL" },
          REQUEST,
        ),
      "WORKER_ERROR",
    );
    expectCode(
      () => validateWorkerResponse({ ...ok, result: { ...ok.result, extra: true } }, REQUEST),
      "WORKER_ERROR",
    );
    expectCode(
      () =>
        validateWorkerResponse(
          { protocol: 1, type: "error", jobId: "job_1", code: "CPU_LIMIT", extra: true },
          REQUEST,
        ),
      "WORKER_ERROR",
    );
    expectCode(() => validateWorkerResponse({ ...ok, extra: true }, REQUEST), "WORKER_ERROR");
  });
});
