import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";
import type { BrowserNodeApi } from "@/types/application/cooperative-network/browser-node-api";
import type { BrowserNodeLimits } from "@/types/application/cooperative-network/browser-node-limits";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MemoryBrowserIdentityStore } from "../identity/memory-identity-store";
import {
  encryptFragment,
  generateFragmentId,
  generateStorageKey,
} from "../storage/fragment-crypto";
import {
  MemoryBrowserFragmentStore,
  MemoryBrowserStorageKeyStore,
} from "../storage/memory-fragment-store";
import { MemoryBrowserStorageLedgerStore } from "../storage/memory-ledger-store";
import { createFakeBrowserNodeApi } from "../testing/fake-browser-node-api";
import { FakePeerHub } from "../testing/fake-peer-transport";
import { BrowserNodeRuntime } from "./browser-node-runtime";

const STORAGE_CAPABILITIES: BrowserCapabilities = {
  webCrypto: true,
  indexedDb: true,
  opfs: false,
  webRtc: true,
  webWorker: false,
  wasm: false,
};

const STORAGE_LIMITS: BrowserNodeLimits = {
  storageMb: 1,
  bandwidthMbps: 5,
  processingEnabled: false,
  storageEnabled: true,
};

const OWNER = "owner-storage-runtime";
const NOW = Date.parse("2026-12-29T12:00:00.000Z");

const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
  vi.unstubAllGlobals();
});

async function waitFor(
  predicate: () => boolean,
  message = "condição de armazenamento não atingida no prazo",
  timeoutMs = 3_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error(message);
}

function flipFirstCharacter(value: string): string {
  return `${value[0] === "A" ? "B" : "A"}${value.slice(1)}`;
}

function createNode(
  api: BrowserNodeApi,
  hub: FakePeerHub,
  clock: { now: number },
  options: {
    isVisible?: () => boolean;
    fragments: MemoryBrowserFragmentStore;
    keys?: MemoryBrowserStorageKeyStore;
    ledger?: MemoryBrowserStorageLedgerStore;
  },
) {
  const runtime = new BrowserNodeRuntime({
    api,
    store: new MemoryBrowserIdentityStore(),
    capabilities: STORAGE_CAPABILITIES,
    now: () => clock.now,
    runtimeVersion: "storage-test-1",
    heartbeatIntervalMs: 3_600_000,
    renewWindowMs: 120_000,
    isVisible: options.isVisible ?? (() => true),
    transportFactory: hub.createFactory(),
    networkPollIntervalMs: 5,
    networkReconnectBaseDelayMs: 10,
    networkMaxReconnectAttempts: 2,
    networkConnectTimeoutMs: 1_000,
    fragmentStore: options.fragments,
    storageKeyStore: options.keys ?? new MemoryBrowserStorageKeyStore(),
    storageLedgerStore: options.ledger ?? new MemoryBrowserStorageLedgerStore(),
    storageBackend: "memory",
    storageTimeoutMs: 150,
  });
  cleanups.push(() => runtime.dispose());
  return runtime;
}

async function setupPair(
  options: {
    grantA?: boolean;
    grantB?: boolean;
    connect?: boolean;
    path?: "direct" | "relay";
  } = {},
) {
  const clock = { now: NOW };
  const visibility = { a: true, b: true };
  const fake = createFakeBrowserNodeApi(() => clock.now);
  const hub = new FakePeerHub();
  if (options.path === "relay") hub.path = "relay";
  const fragmentsA = new MemoryBrowserFragmentStore();
  const fragmentsB = new MemoryBrowserFragmentStore();
  const keysA = new MemoryBrowserStorageKeyStore();
  const keysB = new MemoryBrowserStorageKeyStore();
  const ledgersA = new MemoryBrowserStorageLedgerStore();
  const ledgersB = new MemoryBrowserStorageLedgerStore();
  const a = createNode(fake.api, hub, clock, {
    fragments: fragmentsA,
    keys: keysA,
    ledger: ledgersA,
    isVisible: () => visibility.a,
  });
  const b = createNode(fake.api, hub, clock, {
    fragments: fragmentsB,
    keys: keysB,
    ledger: ledgersB,
    isVisible: () => visibility.b,
  });
  await a.bootstrap(OWNER);
  await b.bootstrap(OWNER);
  const snapshotA = await a.activate(OWNER, { displayName: "A", limits: STORAGE_LIMITS });
  const snapshotB = await b.activate(OWNER, { displayName: "B", limits: STORAGE_LIMITS });
  const nodeA = snapshotA.nodeId!;
  const nodeB = snapshotB.nodeId!;
  if (options.grantA !== false) await a.grantPermission(nodeA, "STORAGE_STORE", 900);
  if (options.grantB !== false) await b.grantPermission(nodeB, "STORAGE_STORE", 900);
  const pair = {
    clock,
    visibility,
    fake,
    hub,
    a,
    b,
    nodeA,
    nodeB,
    fragmentsA,
    fragmentsB,
    keysA,
    keysB,
    ledgersA,
    ledgersB,
  };
  if (options.connect !== false) await ensureConnected(pair);
  return pair;
}

function isConnected(pair: {
  a: BrowserNodeRuntime;
  b: BrowserNodeRuntime;
  nodeA: string;
  nodeB: string;
}): boolean {
  return (
    pair.a
      .getSnapshot()
      .network.peers.some((peer) => peer.peerNodeId === pair.nodeB && peer.state === "connected") &&
    pair.b
      .getSnapshot()
      .network.peers.some((peer) => peer.peerNodeId === pair.nodeA && peer.state === "connected")
  );
}

async function ensureConnected(pair: {
  a: BrowserNodeRuntime;
  b: BrowserNodeRuntime;
  nodeA: string;
  nodeB: string;
}): Promise<void> {
  if (isConnected(pair)) return;
  await pair.a.connectPeer(pair.nodeB);
  await waitFor(() => isConnected(pair), "handshake P2P não concluiu dos dois lados");
}

describe("BrowserNodeRuntime — etapa H (armazenamento cooperativo)", () => {
  it("guarda fragmento cifrado, replica por P2P direto, consome permissão e recupera cópia local corrompida", async () => {
    const pair = await setupPair();
    const data = new TextEncoder().encode("fragmento cooperativo ponta a ponta");

    const result = await pair.a.storeFragment(OWNER, { data, ttlMs: 60_000 });
    const fragmentId = result.manifest.fragmentId;

    expect(result.manifest.ownerNodeId).toBe(pair.nodeA);
    expect(result.replicatedTo).toEqual([pair.nodeB]);
    expect(result.failedPeers).toEqual([]);
    expect(pair.fake.calls.filter((call) => call === "consumePermission")).toHaveLength(2);

    expect(pair.a.getSnapshot().storage).toMatchObject({
      backend: "memory",
      available: true,
      fragmentsStored: 1,
      bytesUsed: result.manifest.byteLength,
      bytesLimit: 1024 * 1024,
      uploads: 1,
      downloads: 0,
      lastErrorCode: null,
    });
    expect(pair.b.getSnapshot().storage).toMatchObject({
      fragmentsStored: 1,
      bytesUsed: result.manifest.byteLength,
      uploads: 0,
    });
    expect(await pair.fragmentsB.list(pair.nodeA)).toEqual([result.manifest]);
    expect(await pair.ledgersA.load(OWNER)).toEqual([
      { manifest: result.manifest, peers: [pair.nodeB] },
    ]);
    expect(
      pair.a.getSnapshot().network.peers.find((peer) => peer.peerNodeId === pair.nodeB)?.path,
    ).toBe("direct");
    expect(pair.a.getSnapshot().network.directMessages).toBeGreaterThan(0);

    expect([...(await pair.a.getFragment(OWNER, fragmentId))]).toEqual([...data]);

    pair.fragmentsA.corruptForTests(pair.nodeA, fragmentId, (fragment) => {
      fragment.ciphertextBase64Url = flipFirstCharacter(fragment.ciphertextBase64Url);
    });
    const recovered = await pair.a.getFragment(OWNER, fragmentId);
    expect([...recovered]).toEqual([...data]);
    expect(pair.a.getSnapshot().storage).toMatchObject({
      corrupted: 1,
      downloads: 1,
      fragmentsStored: 1,
    });
    const repaired = await pair.fragmentsA.get(pair.nodeA, fragmentId);
    expect(repaired?.manifest.digestBase64Url).toBe(result.manifest.digestBase64Url);
  });

  it("cai para relay (TURN) sem perder a réplica nem a leitura remota", async () => {
    const pair = await setupPair({ path: "relay" });
    expect(
      pair.a.getSnapshot().network.peers.find((peer) => peer.peerNodeId === pair.nodeB)?.path,
    ).toBe("relay");

    const data = new TextEncoder().encode("conteúdo roteado por relay");
    const result = await pair.a.storeFragment(OWNER, {
      data,
      ttlMs: 60_000,
      replicas: 1,
    });
    expect(result.replicatedTo).toEqual([pair.nodeB]);
    expect(pair.a.getSnapshot().network.relayMessages).toBeGreaterThan(0);
    expect(pair.a.getSnapshot().network.directMessages).toBe(0);

    await pair.fragmentsA.delete(pair.nodeA, result.manifest.fragmentId);
    expect([...(await pair.a.getFragment(OWNER, result.manifest.fragmentId))]).toEqual([...data]);
    expect(pair.a.getSnapshot().storage.downloads).toBe(1);
  });

  it("sem permissão STORAGE_STORE no par a réplica falha sem derrubar o armazenamento local", async () => {
    const pair = await setupPair({ grantB: false });
    const data = new TextEncoder().encode("guardado só localmente");

    const result = await pair.a.storeFragment(OWNER, { data, ttlMs: 60_000 });

    expect(result.replicatedTo).toEqual([]);
    expect(result.failedPeers).toEqual([pair.nodeB]);
    expect(pair.a.getSnapshot().storage).toMatchObject({
      fragmentsStored: 1,
      uploads: 0,
      lastErrorCode: "BROWSER_PERMISSION_REQUIRED",
    });
    expect(pair.b.getSnapshot().storage).toMatchObject({
      fragmentsStored: 0,
      lastErrorCode: "BROWSER_PERMISSION_REQUIRED",
    });
    expect(await pair.fragmentsB.count()).toBe(0);
    expect([...(await pair.a.getFragment(OWNER, result.manifest.fragmentId))]).toEqual([...data]);

    await expect(
      pair.b.storeFragment(OWNER, { data, ttlMs: 60_000, targetPeers: [] }),
    ).rejects.toMatchObject({ code: "BROWSER_PERMISSION_REQUIRED" });
  });

  it("detecta corrupção na réplica remota, apaga o fragmento inválido e reporta STORAGE_CORRUPTED", async () => {
    const pair = await setupPair();
    const data = new TextEncoder().encode("réplica remota adulterada");
    const result = await pair.a.storeFragment(OWNER, {
      data,
      ttlMs: 60_000,
      replicas: 1,
    });
    const fragmentId = result.manifest.fragmentId;

    await pair.fragmentsA.delete(pair.nodeA, fragmentId);
    pair.fragmentsB.corruptForTests(pair.nodeA, fragmentId, (fragment) => {
      fragment.ciphertextBase64Url = flipFirstCharacter(fragment.ciphertextBase64Url);
    });

    await expect(pair.a.getFragment(OWNER, fragmentId)).rejects.toMatchObject({
      code: "STORAGE_CORRUPTED",
    });
    expect(pair.a.getSnapshot().storage).toMatchObject({
      lastErrorCode: "STORAGE_CORRUPTED",
      downloads: 0,
    });
    expect(pair.b.getSnapshot().storage.corrupted).toBeGreaterThanOrEqual(1);
    expect(await pair.fragmentsB.get(pair.nodeA, fragmentId)).toBeNull();
  });

  it("perde acesso à réplica enquanto o par está fora, e recupera ao reconectar", async () => {
    const pair = await setupPair();
    const data = new TextEncoder().encode("sobrevive à desconexão do par");
    const result = await pair.a.storeFragment(OWNER, {
      data,
      ttlMs: 60_000,
      replicas: 1,
    });
    const fragmentId = result.manifest.fragmentId;

    pair.visibility.b = false;
    await pair.b.bootstrap(OWNER);
    await waitFor(
      () =>
        !pair.a
          .getSnapshot()
          .network.peers.some(
            (peer) => peer.peerNodeId === pair.nodeB && peer.state === "connected",
          ),
      "conexão P2P não caiu depois de ocultar o par",
    );

    pair.fragmentsA.corruptForTests(pair.nodeA, fragmentId, (fragment) => {
      fragment.ciphertextBase64Url = flipFirstCharacter(fragment.ciphertextBase64Url);
    });
    await expect(pair.a.getFragment(OWNER, fragmentId)).rejects.toMatchObject({
      code: "STORAGE_CORRUPTED",
    });

    pair.visibility.b = true;
    await pair.b.bootstrap(OWNER);
    await ensureConnected(pair);

    const recovered = await pair.a.getFragment(OWNER, fragmentId);
    expect([...recovered]).toEqual([...data]);
    expect(pair.a.getSnapshot().storage.downloads).toBe(1);
    expect(pair.a.getSnapshot().storage.fragmentsStored).toBe(1);
  });

  it("expira fragmentos local e remotamente no sweep e na leitura vencida", async () => {
    const pair = await setupPair();
    const first = await pair.a.storeFragment(OWNER, {
      data: new Uint8Array(12).fill(5),
      ttlMs: 1_000,
      replicas: 1,
    });

    pair.clock.now += 2_000;
    expect(await pair.a.sweepExpiredFragments(OWNER)).toBe(1);
    expect(pair.a.getSnapshot().storage).toMatchObject({
      fragmentsStored: 0,
      expired: 1,
    });
    expect(pair.a.getSnapshot().storage.releases).toBeGreaterThanOrEqual(1);
    expect(await pair.fragmentsB.get(pair.nodeA, first.manifest.fragmentId)).toBeNull();
    expect(pair.b.getSnapshot().storage.fragmentsStored).toBe(0);
    expect(await pair.ledgersA.load(OWNER)).toEqual([]);

    const second = await pair.a.storeFragment(OWNER, {
      data: new Uint8Array(8).fill(9),
      ttlMs: 1_000,
      replicas: 1,
    });
    pair.clock.now += 2_000;
    await expect(pair.a.getFragment(OWNER, second.manifest.fragmentId)).rejects.toMatchObject({
      code: "STORAGE_FRAGMENT_EXPIRED",
    });
    expect(pair.a.getSnapshot().storage.fragmentsStored).toBe(0);
    expect(await pair.fragmentsA.get(pair.nodeA, second.manifest.fragmentId)).toBeNull();
    expect(await pair.fragmentsB.get(pair.nodeA, second.manifest.fragmentId)).toBeNull();
    expect(await pair.ledgersA.load(OWNER)).toEqual([]);
  });

  it("reconcilia de forma determinística: reenvia ausente, resolve conflito e libera órfão", async () => {
    const pair = await setupPair();
    const result = await pair.a.storeFragment(OWNER, {
      data: new TextEncoder().encode("reconciliação determinística"),
      ttlMs: 60_000,
      replicas: 1,
    });
    const fragmentId = result.manifest.fragmentId;

    await pair.fragmentsB.delete(pair.nodeA, fragmentId);
    const reupload = await pair.a.reconcileStorage(OWNER, pair.nodeB);
    expect(reupload).toEqual({
      peerNodeId: pair.nodeB,
      checked: 1,
      uploaded: 1,
      released: 0,
      conflicts: 0,
      expired: 0,
      failed: 0,
    });
    expect(pair.a.getSnapshot().storage).toMatchObject({ uploads: 2, reconciled: 1 });
    expect(await pair.fragmentsB.get(pair.nodeA, fragmentId)).toEqual({
      manifest: result.manifest,
      ciphertextBase64Url: expect.any(String),
    });

    const remoteConflict = await pair.fragmentsB.get(pair.nodeA, fragmentId);
    await pair.fragmentsB.put(pair.nodeA, {
      manifest: {
        ...remoteConflict!.manifest,
        expiresAt: remoteConflict!.manifest.expiresAt + 1_000,
      },
      ciphertextBase64Url: remoteConflict!.ciphertextBase64Url,
    });
    const conflict = await pair.a.reconcileStorage(OWNER, pair.nodeB);
    expect(conflict).toMatchObject({
      checked: 1,
      uploaded: 1,
      conflicts: 1,
      failed: 0,
    });
    expect((await pair.fragmentsB.get(pair.nodeA, fragmentId))?.manifest).toEqual(result.manifest);
    expect(pair.a.getSnapshot().storage).toMatchObject({ uploads: 3, reconciled: 2 });

    const orphanKey = await generateStorageKey();
    const orphan = await encryptFragment({
      key: orphanKey,
      ownerNodeId: pair.nodeA,
      fragmentId: generateFragmentId(),
      createdAt: pair.clock.now,
      expiresAt: pair.clock.now + 60_000,
      plaintext: new TextEncoder().encode("órfão sem ledger"),
    });
    await pair.fragmentsB.put(pair.nodeA, orphan);
    const orphanReport = await pair.a.reconcileStorage(OWNER, pair.nodeB);
    expect(orphanReport).toMatchObject({
      released: 1,
      uploaded: 0,
      failed: 0,
    });
    expect(await pair.fragmentsB.get(pair.nodeA, orphan.manifest.fragmentId)).toBeNull();
    expect(pair.a.getSnapshot().storage.reconciled).toBe(3);

    await expect(pair.a.reconcileStorage(OWNER, "nb_par_desconhecido")).rejects.toMatchObject({
      code: "STORAGE_PEER_UNAVAILABLE",
    });
  });

  it("ciclo de vida: ocultar/suspender/desativar pausam e revogar limpa o armazenamento local", async () => {
    const pair = await setupPair();
    const data = new TextEncoder().encode("ciclo de vida do storage");
    const result = await pair.a.storeFragment(OWNER, {
      data,
      ttlMs: 60_000,
      replicas: 1,
    });
    const fragmentId = result.manifest.fragmentId;

    pair.visibility.a = false;
    await pair.a.bootstrap(OWNER);
    await expect(
      pair.a.storeFragment(OWNER, { data, ttlMs: 60_000, targetPeers: [] }),
    ).rejects.toMatchObject({ code: "STORAGE_INACTIVE" });
    await expect(pair.a.getFragment(OWNER, fragmentId)).rejects.toMatchObject({
      code: "STORAGE_INACTIVE",
    });

    pair.visibility.a = true;
    await pair.a.bootstrap(OWNER);
    await ensureConnected(pair);
    expect([...(await pair.a.getFragment(OWNER, fragmentId))]).toEqual([...data]);

    pair.a.suspend();
    await expect(pair.a.getFragment(OWNER, fragmentId)).rejects.toMatchObject({
      code: "STORAGE_INACTIVE",
    });
    await pair.a.bootstrap(OWNER);
    await ensureConnected(pair);

    await pair.a.updateLimits(OWNER, { ...STORAGE_LIMITS, storageEnabled: false });
    await expect(
      pair.a.storeFragment(OWNER, { data, ttlMs: 60_000, targetPeers: [] }),
    ).rejects.toMatchObject({ code: "STORAGE_CONSENT_REQUIRED" });
    await expect(pair.a.getFragment(OWNER, fragmentId)).rejects.toMatchObject({
      code: "STORAGE_CONSENT_REQUIRED",
    });

    const keyBefore = await pair.keysA.getOrCreate(OWNER);
    await pair.a.revoke(OWNER, pair.nodeA);
    expect(pair.a.getSnapshot().phase).toBe("inactive");
    expect(pair.a.getSnapshot().storage).toMatchObject({
      fragmentsStored: 0,
      bytesUsed: 0,
    });
    expect(await pair.fragmentsA.count()).toBe(0);
    expect(await pair.ledgersA.load(OWNER)).toEqual([]);
    expect(await pair.keysA.getOrCreate(OWNER)).not.toBe(keyBefore);

    await expect(
      pair.a.storeFragment(OWNER, { data, ttlMs: 60_000, targetPeers: [] }),
    ).rejects.toMatchObject({ code: "NOT_REGISTERED" });
  });

  it("discardLocal apaga fragmentos, chaves e ledger locais", async () => {
    const fake = createFakeBrowserNodeApi(() => NOW);
    const hub = new FakePeerHub();
    const clock = { now: NOW };
    const fragments = new MemoryBrowserFragmentStore();
    const keys = new MemoryBrowserStorageKeyStore();
    const ledger = new MemoryBrowserStorageLedgerStore();
    const runtime = createNode(fake.api, hub, clock, { fragments, keys, ledger });
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { limits: STORAGE_LIMITS });
    await runtime.grantPermission(active.nodeId!, "STORAGE_STORE", 900);
    const stored = await runtime.storeFragment(OWNER, {
      data: new Uint8Array(16).fill(1),
      ttlMs: 60_000,
      targetPeers: [],
    });
    expect(await fragments.count()).toBe(1);
    const keyBefore = await keys.getOrCreate(OWNER);

    await runtime.discardLocal(OWNER);
    expect(await fragments.count()).toBe(0);
    expect(await ledger.load(OWNER)).toEqual([]);
    expect(await keys.getOrCreate(OWNER)).not.toBe(keyBefore);
    expect(runtime.getSnapshot().phase).toBe("inactive");
    expect(runtime.getSnapshot().storage).toMatchObject({
      fragmentsStored: 0,
      bytesUsed: 0,
    });
    await expect(runtime.getFragment(OWNER, stored.manifest.fragmentId)).rejects.toMatchObject({
      code: "NOT_REGISTERED",
    });
  });

  it("sem OPFS nem IndexedDB o backend fica unavailable e as operações falham explícito", async () => {
    vi.stubGlobal("indexedDB", undefined);
    vi.stubGlobal("navigator", {});
    const fake = createFakeBrowserNodeApi(() => NOW);
    const hub = new FakePeerHub();
    const runtime = new BrowserNodeRuntime({
      api: fake.api,
      store: new MemoryBrowserIdentityStore(),
      capabilities: {
        webCrypto: true,
        indexedDb: true,
        opfs: true,
        webRtc: true,
        webWorker: false,
        wasm: false,
      },
      now: () => NOW,
      runtimeVersion: "storage-test-unavailable",
      heartbeatIntervalMs: 3_600_000,
      renewWindowMs: 120_000,
      isVisible: () => true,
      transportFactory: hub.createFactory(),
      networkPollIntervalMs: 5,
    });
    cleanups.push(() => runtime.dispose());
    await runtime.bootstrap(OWNER);
    const snapshot = await runtime.activate(OWNER, { limits: STORAGE_LIMITS });
    expect(snapshot.storage).toMatchObject({
      backend: "unavailable",
      available: false,
      fragmentsStored: 0,
      bytesUsed: 0,
      bytesLimit: 1024 * 1024,
    });

    await expect(
      runtime.storeFragment(OWNER, { data: new Uint8Array(4), ttlMs: 1_000 }),
    ).rejects.toMatchObject({ code: "STORAGE_UNAVAILABLE" });
    await expect(runtime.listFragments(OWNER)).rejects.toMatchObject({
      code: "STORAGE_UNAVAILABLE",
    });
    await expect(runtime.getFragment(OWNER, "frag_AAAAAAAAAAAAAAAA")).rejects.toMatchObject({
      code: "STORAGE_UNAVAILABLE",
    });
    expect(runtime.getSnapshot().storage.lastErrorCode).toBe("STORAGE_UNAVAILABLE");
  });
});
