import type { BrowserStoredFragment } from "@/types/application/cooperative-network/browser-stored-fragment";
import { afterEach, describe, expect, it, vi } from "vitest";

import { encryptFragment, generateFragmentId, generateStorageKey } from "./fragment-crypto";
import { COOPERATIVE_DATABASE_STORES } from "./indexeddb";
import { IndexedDbBrowserFragmentStore } from "./indexeddb-fragment-store";
import { IndexedDbBrowserStorageKeyStore } from "./indexeddb-key-store";
import { IndexedDbBrowserStorageLedgerStore } from "./indexeddb-ledger-store";
import { MemoryBrowserFragmentStore, MemoryBrowserStorageKeyStore } from "./memory-fragment-store";
import { MemoryBrowserStorageLedgerStore } from "./memory-ledger-store";

const NOW = Date.parse("2026-12-29T12:00:00.000Z");
const OWNER_A = "nb_store_owner_a";
const OWNER_B = "nb_store_owner_b";

afterEach(() => {
  vi.unstubAllGlobals();
});

async function makeFragment(
  ownerNodeId: string,
  createdAt = NOW,
  ttlMs = 60_000,
): Promise<BrowserStoredFragment> {
  const key = await generateStorageKey();
  return encryptFragment({
    key,
    ownerNodeId,
    fragmentId: generateFragmentId(),
    createdAt,
    expiresAt: createdAt + ttlMs,
    plaintext: new TextEncoder().encode("fragmento de teste"),
  });
}

describe("stores em memória de armazenamento cooperativo", () => {
  it("MemoryBrowserFragmentStore isola donos, clona manifestos e varre expirados", async () => {
    const store = new MemoryBrowserFragmentStore();
    const first = await makeFragment(OWNER_A);
    const second = await makeFragment(OWNER_A, NOW, 1_000);
    const other = await makeFragment(OWNER_B);
    await store.put(OWNER_A, first);
    await store.put(OWNER_A, second);
    await store.put(OWNER_B, other);

    expect(await store.count()).toBe(3);
    expect(await store.totalBytes()).toBe(
      first.manifest.byteLength + second.manifest.byteLength + other.manifest.byteLength,
    );
    expect(await store.list(OWNER_A)).toHaveLength(2);

    const loaded = await store.get(OWNER_A, first.manifest.fragmentId);
    expect(loaded).toEqual(first);
    loaded!.manifest.expiresAt = 1;
    expect((await store.get(OWNER_A, first.manifest.fragmentId))!.manifest.expiresAt).toBe(
      first.manifest.expiresAt,
    );

    expect(await store.sweepExpired(NOW + 2_000)).toBe(1);
    expect(await store.get(OWNER_A, second.manifest.fragmentId)).toBeNull();
    expect(await store.get(OWNER_B, other.manifest.fragmentId)).not.toBeNull();
    expect(await store.delete(OWNER_A, first.manifest.fragmentId)).toBe(true);
    expect(await store.delete(OWNER_A, first.manifest.fragmentId)).toBe(false);
    await store.clearOwner(OWNER_A);
    expect(await store.list(OWNER_A)).toEqual([]);
    await store.clearAll();
    expect(await store.count()).toBe(0);
    expect(() => store.corruptForTests(OWNER_B, "frag_AAAAAAAAAAAAAAAA", () => undefined)).toThrow(
      /inexistente/,
    );
  });

  it("MemoryBrowserStorageKeyStore reusa a chave por dono e troca ao limpar", async () => {
    const store = new MemoryBrowserStorageKeyStore();
    const first = await store.getOrCreate("user-a");
    expect(await store.getOrCreate("user-a")).toBe(first);
    expect(await store.getOrCreate("user-b")).not.toBe(first);
    await store.clear("user-a");
    expect(await store.getOrCreate("user-a")).not.toBe(first);
    const again = await store.getOrCreate("user-a");
    await store.clearAll();
    expect(await store.getOrCreate("user-a")).not.toBe(again);
  });

  it("MemoryBrowserStorageLedgerStore clona entradas e limpa por dono", async () => {
    const store = new MemoryBrowserStorageLedgerStore();
    const fragment = await makeFragment(OWNER_A);
    await store.save("user-a", [{ manifest: fragment.manifest, peers: [OWNER_B] }]);
    const loaded = await store.load("user-a");
    expect(loaded).toEqual([{ manifest: fragment.manifest, peers: [OWNER_B] }]);
    loaded[0].peers.push("nb_outro");
    loaded[0].manifest.expiresAt = 1;
    expect(await store.load("user-a")).toEqual([{ manifest: fragment.manifest, peers: [OWNER_B] }]);
    expect(await store.load("user-b")).toEqual([]);
    await store.clear("user-a");
    expect(await store.load("user-a")).toEqual([]);
    await store.save("user-b", [{ manifest: fragment.manifest, peers: [] }]);
    await store.clearAll();
    expect(await store.load("user-b")).toEqual([]);
  });
});

describe("stores IndexedDB v4 (fragmentos, chaves e ledger)", () => {
  it("declara os stores aditivos da etapa H no banco cooperativo", () => {
    expect(COOPERATIVE_DATABASE_STORES).toMatchObject({
      identity: "browser-identities",
      execution: "execution-jobs",
      security: "security-state",
      executionLeases: "execution-leases",
      storageFragments: "storage-fragments",
      storageKeys: "storage-keys",
      storageLedger: "storage-ledger",
    });
  });

  it("falha explicitamente sem IndexedDB em todas as operações", async () => {
    vi.stubGlobal("indexedDB", undefined);
    const fragment = await makeFragment(OWNER_A);
    const fragments = new IndexedDbBrowserFragmentStore();
    await expect(fragments.put(OWNER_A, fragment)).rejects.toThrow(/IndexedDB indisponível/);
    await expect(fragments.get(OWNER_A, fragment.manifest.fragmentId)).rejects.toThrow(
      /IndexedDB indisponível/,
    );
    await expect(fragments.delete(OWNER_A, fragment.manifest.fragmentId)).rejects.toThrow(
      /IndexedDB indisponível/,
    );
    await expect(fragments.list(OWNER_A)).rejects.toThrow(/IndexedDB indisponível/);
    await expect(fragments.count()).rejects.toThrow(/IndexedDB indisponível/);
    await expect(fragments.totalBytes()).rejects.toThrow(/IndexedDB indisponível/);
    await expect(fragments.sweepExpired(NOW)).rejects.toThrow(/IndexedDB indisponível/);
    await expect(fragments.clearOwner(OWNER_A)).rejects.toThrow(/IndexedDB indisponível/);
    await expect(fragments.clearAll()).rejects.toThrow(/IndexedDB indisponível/);

    const keys = new IndexedDbBrowserStorageKeyStore();
    await expect(keys.getOrCreate("user-a")).rejects.toThrow(/IndexedDB indisponível/);
    await expect(keys.clear("user-a")).rejects.toThrow(/IndexedDB indisponível/);
    await expect(keys.clearAll()).rejects.toThrow(/IndexedDB indisponível/);

    const ledger = new IndexedDbBrowserStorageLedgerStore();
    await expect(ledger.load("user-a")).rejects.toThrow(/IndexedDB indisponível/);
    await expect(
      ledger.save("user-a", [{ manifest: fragment.manifest, peers: [] }]),
    ).rejects.toThrow(/IndexedDB indisponível/);
    await expect(ledger.clear("user-a")).rejects.toThrow(/IndexedDB indisponível/);
    await expect(ledger.clearAll()).rejects.toThrow(/IndexedDB indisponível/);
  });
});
