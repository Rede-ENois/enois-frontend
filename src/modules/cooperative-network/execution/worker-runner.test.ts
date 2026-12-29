import { describe, expect, it } from "vitest";

import { CooperativeNetworkError } from "../runtime/cooperative-error";
import { createFakeWorkerFactory } from "../testing/fake-browser-worker";
import { BrowserWorkerRunner } from "./worker-runner";

const REQUEST = {
  protocol: 1 as const,
  type: "execute" as const,
  jobId: "job_1",
  kind: "SHA256_DIGEST" as const,
  payload: { dataBase64Url: "" },
  cpuMs: 500,
};
const RESULT = {
  protocol: 1 as const,
  type: "result" as const,
  jobId: "job_1",
  result: {
    kind: "SHA256_DIGEST" as const,
    digestBase64Url: "47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU",
    byteLength: 0,
  },
};

describe("ciclo de vida do worker por tarefa", () => {
  it("envia o pedido uma vez, valida a resposta e encerra o worker", async () => {
    const harness = createFakeWorkerFactory((_message, worker) => worker.respond(RESULT));
    const runner = new BrowserWorkerRunner(harness.factory, REQUEST, 1_000);
    await expect(runner.promise).resolves.toEqual(RESULT);
    expect(harness.workers).toHaveLength(1);
    expect(harness.workers[0].posted).toEqual([REQUEST]);
    expect(harness.workers[0].terminateCount).toBe(1);
  });

  it("marca timeout, encerra o worker e ignora resposta tardia", async () => {
    const harness = createFakeWorkerFactory();
    const runner = new BrowserWorkerRunner(harness.factory, REQUEST, 15);
    await expect(runner.promise).rejects.toMatchObject({ code: "TASK_TIMEOUT" });
    expect(harness.workers[0].terminateCount).toBe(1);
    expect(harness.workers[0].onmessage).toBeNull();
    expect(() => harness.workers[0].respond(RESULT)).not.toThrow();
  });

  it("cancelamento encerra o worker e rejeita com TASK_CANCELLED", async () => {
    const harness = createFakeWorkerFactory();
    const runner = new BrowserWorkerRunner(harness.factory, REQUEST, 5_000);
    runner.cancel();
    await expect(runner.promise).rejects.toMatchObject({ code: "TASK_CANCELLED" });
    expect(harness.workers[0].terminateCount).toBe(1);
  });

  it("erro do worker e mensagem fora do protocolo terminam o worker com WORKER_ERROR", async () => {
    const failing = createFakeWorkerFactory((_message, worker) => worker.fail());
    await expect(
      new BrowserWorkerRunner(failing.factory, REQUEST, 1_000).promise,
    ).rejects.toMatchObject({ code: "WORKER_ERROR" });
    expect(failing.workers[0].terminateCount).toBe(1);

    const corrupted = createFakeWorkerFactory((_message, worker) =>
      worker.respond({ ...RESULT, jobId: "job_2" }),
    );
    await expect(
      new BrowserWorkerRunner(corrupted.factory, REQUEST, 1_000).promise,
    ).rejects.toMatchObject({ code: "WORKER_ERROR" });
    expect(corrupted.workers[0].terminateCount).toBe(1);
  });

  it("preserva erro tipado do worker e falha explícita quando criar worker é impossível", async () => {
    const refused = createFakeWorkerFactory((_message, worker) =>
      worker.respond({ protocol: 1, type: "error", jobId: "job_1", code: "CPU_LIMIT" }),
    );
    await expect(
      new BrowserWorkerRunner(refused.factory, REQUEST, 1_000).promise,
    ).rejects.toMatchObject({ code: "CPU_LIMIT" });

    const runner = new BrowserWorkerRunner(
      () => {
        throw new CooperativeNetworkError("WORKER_UNSUPPORTED", "Sem worker.");
      },
      REQUEST,
      1_000,
    );
    await expect(runner.promise).rejects.toMatchObject({ code: "WORKER_UNSUPPORTED" });
  });
});
