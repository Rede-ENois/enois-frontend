import { afterEach, describe, expect, it, vi } from "vitest";

import { IndexedDbBrowserDiscoveryStore } from "./indexeddb-discovery-store";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("IndexedDbBrowserDiscoveryStore", () => {
  it("falha de forma explícita quando o navegador não oferece IndexedDB", async () => {
    vi.stubGlobal("indexedDB", undefined);
    const store = new IndexedDbBrowserDiscoveryStore();
    const state = {
      version: 1 as const,
      trusted: [],
      entries: [],
      updatedAt: Date.parse("2026-12-30T12:00:00.000Z"),
    };

    await expect(store.load("owner-1")).rejects.toThrow(/IndexedDB indisponível/);
    await expect(store.save("owner-1", state)).rejects.toThrow(/IndexedDB indisponível/);
    await expect(store.clear("owner-1")).rejects.toThrow(/IndexedDB indisponível/);
  });
});
