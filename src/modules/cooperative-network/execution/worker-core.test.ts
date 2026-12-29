import { describe, expect, it } from "vitest";

import { base64UrlEncode } from "../encoding/base64url";
import { executeWorkerRequest } from "./worker-core";

const EMPTY_DIGEST = "47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU";
const ABC_DIGEST = "ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0";

function request(overrides: Record<string, unknown> = {}) {
  return {
    protocol: 1,
    type: "execute",
    jobId: "job_1",
    kind: "SHA256_DIGEST",
    payload: { dataBase64Url: base64UrlEncode(new TextEncoder().encode("abc")) },
    cpuMs: 1_000,
    ...overrides,
  };
}

describe("núcleo do worker isolado", () => {
  it("calcula SHA-256 com WebCrypto real para payload vazio e não vazio", async () => {
    const empty = await executeWorkerRequest(request({ payload: { dataBase64Url: "" } }));
    expect(empty).toEqual({
      protocol: 1,
      type: "result",
      jobId: "job_1",
      result: { kind: "SHA256_DIGEST", digestBase64Url: EMPTY_DIGEST, byteLength: 0 },
    });

    const withData = await executeWorkerRequest(request());
    expect(withData).toEqual({
      protocol: 1,
      type: "result",
      jobId: "job_1",
      result: { kind: "SHA256_DIGEST", digestBase64Url: ABC_DIGEST, byteLength: 3 },
    });
  });

  it("devolve CPU_LIMIT quando o tempo de execução passa do orçamento", async () => {
    let clock = 0;
    const response = await executeWorkerRequest(request({ cpuMs: 50 }), {
      now: () => clock,
      digest: async () => {
        clock = 51;
        return EMPTY_DIGEST;
      },
    });
    expect(response).toEqual({
      protocol: 1,
      type: "error",
      jobId: "job_1",
      code: "CPU_LIMIT",
    });
  });

  it("recusa tipo fora da allowlist, código no payload e campo extra sem executar nada", async () => {
    const unsupported = await executeWorkerRequest(request({ kind: "EVAL" }));
    expect(unsupported).toMatchObject({ type: "error", code: "TASK_KIND_UNSUPPORTED" });

    const payloadCode = await executeWorkerRequest(
      request({ payload: { dataBase64Url: "", code: "alert(1)" } }),
    );
    expect(payloadCode).toMatchObject({ type: "error", code: "TASK_PAYLOAD_INVALID" });

    const extraField = await executeWorkerRequest(request({ source: "fetch('https://x')" }));
    expect(extraField).toMatchObject({ type: "error", code: "TASK_PAYLOAD_INVALID" });
  });

  it("ignora mensagem sem jobId e converte falha do digest em WORKER_FAILED", async () => {
    expect(await executeWorkerRequest({ protocol: 1 })).toBeNull();
    const failed = await executeWorkerRequest(request(), {
      digest: async () => {
        throw new Error("WebCrypto falhou");
      },
    });
    expect(failed).toEqual({
      protocol: 1,
      type: "error",
      jobId: "job_1",
      code: "WORKER_FAILED",
    });
  });
});
