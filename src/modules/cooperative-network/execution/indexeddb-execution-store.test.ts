import { afterEach, describe, expect, it, vi } from "vitest";

import { IndexedDbBrowserExecutionStore } from "./indexeddb-execution-store";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("IndexedDbBrowserExecutionStore", () => {
  it("falha explicitamente sem IndexedDB em todas as operações", async () => {
    vi.stubGlobal("indexedDB", undefined);
    const store = new IndexedDbBrowserExecutionStore();
    await expect(store.list("owner-1")).rejects.toThrow(/IndexedDB indisponível/);
    await expect(
      store.save({
        version: 1,
        ownerUserId: "owner-1",
        jobId: "job_1",
        idempotencyKey: "k1",
        kind: "SHA256_DIGEST",
        payload: { dataBase64Url: "" },
        payloadBytes: 0,
        timeoutMs: 1_000,
        cpuMs: 500,
        attempts: 0,
        status: "QUEUED",
        result: null,
        errorCode: null,
        createdAt: new Date().toISOString(),
        startedAt: null,
        finishedAt: null,
      }),
    ).rejects.toThrow(/IndexedDB indisponível/);
    await expect(store.delete("owner-1", "job_1")).rejects.toThrow(/IndexedDB indisponível/);
    await expect(store.clear("owner-1")).rejects.toThrow(/IndexedDB indisponível/);
  });
});
