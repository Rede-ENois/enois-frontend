import type { BrowserFragmentStore } from "@/types/application/cooperative-network/browser-fragment-store";
import type { BrowserStorageBackend } from "@/types/application/cooperative-network/browser-storage-backend";
import type { BrowserStorageKeyStore } from "@/types/application/cooperative-network/browser-storage-key-store";
import type { BrowserStorageLedgerStore } from "@/types/application/cooperative-network/browser-storage-ledger-store";
import type { BrowserStorageSnapshot } from "@/types/application/cooperative-network/browser-storage-snapshot";
import { describe, expect, it, vi } from "vitest";

import { generateDeviceKey } from "../identity/device-key";
import { MAX_FRAGMENT_BYTES } from "./fragment-crypto";
import { MemoryBrowserFragmentStore, MemoryBrowserStorageKeyStore } from "./memory-fragment-store";
import { MemoryBrowserStorageLedgerStore } from "./memory-ledger-store";
import { BrowserStorageCoordinator } from "./storage-coordinator";
import { MAX_FRAGMENT_TTL_MS } from "./storage-protocol";

const OWNER_USER = "owner-storage-unit";
const LOCAL_NODE = "nb_storage_local";
const NOW = Date.parse("2026-12-29T12:00:00.000Z");
const MISSING_FRAGMENT_ID = "frag_AAAAAAAAAAAAAAAA";

async function createHarness(
  options: {
    store?: BrowserFragmentStore | null;
    backend?: BrowserStorageBackend;
    keyStore?: BrowserStorageKeyStore;
    ledgerStore?: BrowserStorageLedgerStore;
    limitBytes?: number;
    storageEnabled?: boolean;
    canOperate?: boolean;
  } = {},
) {
  const device = await generateDeviceKey();
  const store = options.store === undefined ? new MemoryBrowserFragmentStore() : options.store;
  const keyStore = options.keyStore ?? new MemoryBrowserStorageKeyStore();
  const ledgerStore = options.ledgerStore ?? new MemoryBrowserStorageLedgerStore();
  let limitBytes = options.limitBytes ?? 1_024;
  let storageEnabled = options.storageEnabled ?? true;
  let canOperate = options.canOperate ?? true;
  let nowMs = NOW;
  const consumePermission = vi.fn(async () => undefined);
  const snapshots: BrowserStorageSnapshot[] = [];
  const coordinator = new BrowserStorageCoordinator({
    store,
    backend: options.backend ?? (store ? "memory" : "unavailable"),
    keyStore,
    ledgerStore,
    getLocal: () => ({
      ownerUserId: OWNER_USER,
      nodeId: LOCAL_NODE,
      privateKey: device.privateKey,
    }),
    canOperate: () => canOperate,
    isStorageEnabled: () => storageEnabled,
    getBytesLimit: () => limitBytes,
    consumePermission,
    getConnectedPeers: () => [],
    getPeerJwk: () => null,
    sendFrame: () => false,
    now: () => nowMs,
    onChange: (snapshot) => snapshots.push(snapshot),
  });
  return {
    coordinator,
    store,
    keyStore,
    ledgerStore,
    consumePermission,
    snapshots,
    advance: (ms: number) => {
      nowMs += ms;
    },
    setLimit: (value: number) => {
      limitBytes = value;
    },
    setStorageEnabled: (value: boolean) => {
      storageEnabled = value;
    },
    setCanOperate: (value: boolean) => {
      canOperate = value;
    },
  };
}

describe("BrowserStorageCoordinator (unidade)", () => {
  it("inicia pausado, cifra e guarda localmente, persiste ledger e libera o fragmento", async () => {
    const harness = await createHarness();
    await harness.coordinator.refresh();
    expect(harness.coordinator.getSnapshot()).toMatchObject({
      backend: "memory",
      available: true,
      fragmentsStored: 0,
      bytesUsed: 0,
      bytesLimit: 1_024,
    });

    const bytes = new TextEncoder().encode("fragmento local de teste");
    await expect(
      harness.coordinator.storeFragment(OWNER_USER, { data: bytes, ttlMs: 60_000 }),
    ).rejects.toMatchObject({ code: "STORAGE_INACTIVE" });

    harness.coordinator.setActive(true);
    expect(harness.coordinator.isActive()).toBe(true);
    const result = await harness.coordinator.storeFragment(OWNER_USER, {
      data: bytes,
      ttlMs: 60_000,
    });

    expect(result.manifest.ownerNodeId).toBe(LOCAL_NODE);
    expect(result.manifest.byteLength).toBe(bytes.byteLength + 16);
    expect(result.replicatedTo).toEqual([]);
    expect(result.failedPeers).toEqual([]);
    expect(harness.consumePermission).toHaveBeenCalledTimes(1);
    expect(await harness.store!.get(LOCAL_NODE, result.manifest.fragmentId)).not.toBeNull();
    expect((await harness.store!.list(LOCAL_NODE)).map((item) => item.fragmentId)).toEqual([
      result.manifest.fragmentId,
    ]);
    const ledger = await harness.ledgerStore.load(OWNER_USER);
    expect(ledger).toEqual([{ manifest: result.manifest, peers: [] }]);
    expect(harness.coordinator.getSnapshot()).toMatchObject({
      available: true,
      fragmentsStored: 1,
      bytesUsed: result.manifest.byteLength,
      bytesLimit: 1_024,
      uploads: 0,
      downloads: 0,
      releases: 0,
    });

    const recovered = await harness.coordinator.getFragment(OWNER_USER, result.manifest.fragmentId);
    expect([...recovered]).toEqual([...bytes]);
    expect(harness.coordinator.getSnapshot().downloads).toBe(0);
    expect(await harness.keyStore.getOrCreate(OWNER_USER)).toBe(
      await harness.keyStore.getOrCreate(OWNER_USER),
    );
    expect(await harness.coordinator.listFragments(OWNER_USER)).toEqual([result.manifest]);

    await harness.coordinator.releaseFragment(OWNER_USER, result.manifest.fragmentId);
    expect(await harness.store!.get(LOCAL_NODE, result.manifest.fragmentId)).toBeNull();
    expect(await harness.ledgerStore.load(OWNER_USER)).toEqual([]);
    expect(harness.coordinator.getSnapshot()).toMatchObject({
      fragmentsStored: 0,
      bytesUsed: 0,
      releases: 1,
    });
    await expect(
      harness.coordinator.getFragment(OWNER_USER, result.manifest.fragmentId),
    ).rejects.toMatchObject({ code: "STORAGE_FRAGMENT_NOT_FOUND" });
    await harness.coordinator.releaseFragment(OWNER_USER, result.manifest.fragmentId);
  });

  it("exige consentimento e rejeita entradas fora dos limites antes de consumir permissão", async () => {
    const harness = await createHarness();
    harness.coordinator.setActive(true);
    harness.setStorageEnabled(false);
    await expect(
      harness.coordinator.storeFragment(OWNER_USER, { data: new Uint8Array(4), ttlMs: 1_000 }),
    ).rejects.toMatchObject({ code: "STORAGE_CONSENT_REQUIRED" });
    await expect(
      harness.coordinator.reconcileWithPeer(OWNER_USER, "nb_outro_par"),
    ).rejects.toMatchObject({ code: "STORAGE_CONSENT_REQUIRED" });
    expect(harness.consumePermission).not.toHaveBeenCalled();

    harness.setStorageEnabled(true);
    const invalidInputs = [
      { data: "não é bytes" as unknown as Uint8Array, ttlMs: 1_000 },
      { data: new Uint8Array(4), ttlMs: 0 },
      { data: new Uint8Array(4), ttlMs: MAX_FRAGMENT_TTL_MS + 1 },
      { data: new Uint8Array(4), ttlMs: 1.5 },
      { data: new Uint8Array(4), ttlMs: 1_000, replicas: -1 },
      { data: new Uint8Array(4), ttlMs: 1_000, replicas: 1.5 },
    ];
    for (const input of invalidInputs) {
      await expect(harness.coordinator.storeFragment(OWNER_USER, input)).rejects.toMatchObject({
        code: "STORAGE_FRAGMENT_INVALID",
      });
    }
    await expect(
      harness.coordinator.storeFragment(OWNER_USER, {
        data: new Uint8Array(MAX_FRAGMENT_BYTES + 1),
        ttlMs: 1_000,
      }),
    ).rejects.toMatchObject({ code: "STORAGE_FRAGMENT_TOO_LARGE" });
    await expect(harness.coordinator.getFragment(OWNER_USER, "curto")).rejects.toMatchObject({
      code: "STORAGE_FRAGMENT_INVALID",
    });
    await expect(harness.coordinator.releaseFragment(OWNER_USER, "curto")).rejects.toMatchObject({
      code: "STORAGE_FRAGMENT_INVALID",
    });
    expect(harness.consumePermission).not.toHaveBeenCalled();
  });

  it("aplica cota local considerando o ciphertext e blocos já gravados", async () => {
    const harness = await createHarness({ limitBytes: 40 });
    harness.coordinator.setActive(true);
    const first = await harness.coordinator.storeFragment(OWNER_USER, {
      data: new Uint8Array(16).fill(3),
      ttlMs: 60_000,
    });
    expect(first.manifest.byteLength).toBe(32);
    expect(harness.coordinator.getSnapshot().bytesUsed).toBe(32);

    await expect(
      harness.coordinator.storeFragment(OWNER_USER, {
        data: new Uint8Array(16).fill(4),
        ttlMs: 60_000,
      }),
    ).rejects.toMatchObject({ code: "STORAGE_QUOTA_EXCEEDED" });
    expect(harness.consumePermission).toHaveBeenCalledTimes(1);
    expect(harness.coordinator.getSnapshot().fragmentsStored).toBe(1);

    harness.setLimit(1_000);
    await harness.coordinator.refresh();
    expect(harness.coordinator.getSnapshot().bytesLimit).toBe(1_000);
  });

  it("sem backend disponível marca snapshot indisponível e falha sem derrubar o coordenador", async () => {
    const harness = await createHarness({ store: null });
    harness.coordinator.setActive(true);

    await harness.coordinator.refresh();
    expect(harness.coordinator.getSnapshot()).toMatchObject({
      backend: "unavailable",
      available: false,
      fragmentsStored: 0,
      bytesUsed: 0,
      bytesLimit: 1_024,
    });
    expect(harness.snapshots.length).toBeGreaterThan(0);

    await expect(
      harness.coordinator.storeFragment(OWNER_USER, { data: new Uint8Array(4), ttlMs: 1_000 }),
    ).rejects.toMatchObject({ code: "STORAGE_UNAVAILABLE" });
    await expect(
      harness.coordinator.getFragment(OWNER_USER, MISSING_FRAGMENT_ID),
    ).rejects.toMatchObject({ code: "STORAGE_UNAVAILABLE" });
    await harness.coordinator.clearAll();
    expect(harness.coordinator.getSnapshot().fragmentsStored).toBe(0);
  });

  it("falha de disco ou de chave vira STORAGE_UNAVAILABLE no snapshot e permite retomar depois", async () => {
    const harness = await createHarness();
    harness.coordinator.setActive(true);
    const putSpy = vi.spyOn(harness.store!, "put").mockRejectedValueOnce(new Error("disco cheio"));

    await expect(
      harness.coordinator.storeFragment(OWNER_USER, { data: new Uint8Array(8), ttlMs: 60_000 }),
    ).rejects.toMatchObject({ code: "STORAGE_UNAVAILABLE" });
    expect(harness.coordinator.getSnapshot()).toMatchObject({
      available: false,
      lastErrorCode: "STORAGE_UNAVAILABLE",
    });
    putSpy.mockRestore();
    await harness.coordinator.refresh();
    expect(harness.coordinator.getSnapshot().available).toBe(true);

    const result = await harness.coordinator.storeFragment(OWNER_USER, {
      data: new Uint8Array(8),
      ttlMs: 60_000,
    });
    expect(result.manifest.byteLength).toBe(24);

    const failingKeys: BrowserStorageKeyStore = {
      getOrCreate: async () => {
        throw new Error("chave indisponível");
      },
      clear: async () => undefined,
      clearAll: async () => undefined,
    };
    const keyHarness = await createHarness({ keyStore: failingKeys });
    keyHarness.coordinator.setActive(true);
    await expect(
      keyHarness.coordinator.storeFragment(OWNER_USER, { data: new Uint8Array(4), ttlMs: 1_000 }),
    ).rejects.toMatchObject({ code: "STORAGE_UNAVAILABLE" });
    expect(keyHarness.coordinator.getSnapshot()).toMatchObject({
      available: false,
      lastErrorCode: "STORAGE_UNAVAILABLE",
    });
  });

  it("expira e libera fragmentos, limpa ledger e recusa fragmento inexistente", async () => {
    const harness = await createHarness();
    harness.coordinator.setActive(true);
    const expiring = await harness.coordinator.storeFragment(OWNER_USER, {
      data: new Uint8Array(8),
      ttlMs: 1_000,
    });
    expect(await harness.coordinator.listFragments(OWNER_USER)).toHaveLength(1);

    harness.advance(2_000);
    expect(await harness.coordinator.listFragments(OWNER_USER)).toEqual([]);
    expect(await harness.store!.get(LOCAL_NODE, expiring.manifest.fragmentId)).toBeNull();
    expect(await harness.ledgerStore.load(OWNER_USER)).toEqual([]);
    expect(harness.coordinator.getSnapshot().expired).toBe(1);

    const second = await harness.coordinator.storeFragment(OWNER_USER, {
      data: new Uint8Array(8),
      ttlMs: 1_000,
    });
    harness.advance(2_000);
    await expect(
      harness.coordinator.getFragment(OWNER_USER, second.manifest.fragmentId),
    ).rejects.toMatchObject({ code: "STORAGE_FRAGMENT_EXPIRED" });
    expect(harness.coordinator.getSnapshot().expired).toBe(2);
    expect(await harness.store!.get(LOCAL_NODE, second.manifest.fragmentId)).toBeNull();
    expect(await harness.ledgerStore.load(OWNER_USER)).toEqual([]);

    await expect(
      harness.coordinator.getFragment(OWNER_USER, MISSING_FRAGMENT_ID),
    ).rejects.toMatchObject({ code: "STORAGE_FRAGMENT_NOT_FOUND" });
    expect(harness.coordinator.getSnapshot().lastErrorCode).toBe("STORAGE_FRAGMENT_NOT_FOUND");
  });

  it("respeita o gate de ciclo de vida (canOperate e pausa)", async () => {
    const harness = await createHarness({ canOperate: false });
    harness.coordinator.setActive(true);
    await expect(
      harness.coordinator.storeFragment(OWNER_USER, { data: new Uint8Array(4), ttlMs: 1_000 }),
    ).rejects.toMatchObject({ code: "STORAGE_INACTIVE" });

    harness.setCanOperate(true);
    const stored = await harness.coordinator.storeFragment(OWNER_USER, {
      data: new Uint8Array(4),
      ttlMs: 1_000,
    });
    expect(stored.manifest.fragmentId).toBeTruthy();
    harness.coordinator.setActive(false);
    await expect(
      harness.coordinator.getFragment(OWNER_USER, stored.manifest.fragmentId),
    ).rejects.toMatchObject({ code: "STORAGE_INACTIVE" });
    await expect(harness.coordinator.sweepExpired(OWNER_USER)).rejects.toMatchObject({
      code: "STORAGE_INACTIVE",
    });
  });
});
