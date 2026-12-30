import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";
import type { BrowserNodeApi } from "@/types/application/cooperative-network/browser-node-api";
import type { BrowserNodeLimits } from "@/types/application/cooperative-network/browser-node-limits";
import type { PeerTransportFactory } from "@/types/application/cooperative-network/peer-transport-factory";
import { afterEach, describe, expect, it } from "vitest";

import { MemoryBrowserDiscoveryStore } from "../discovery/memory-discovery-store";
import { MemoryBrowserIdentityStore } from "../identity/memory-identity-store";
import { createFakeBrowserNodeApi } from "../testing/fake-browser-node-api";
import { FakePeerHub } from "../testing/fake-peer-transport";
import { BrowserNodeRuntime } from "./browser-node-runtime";

const CAPABILITIES: BrowserCapabilities = {
  webCrypto: true,
  indexedDb: true,
  opfs: false,
  webRtc: true,
  webWorker: false,
  wasm: false,
};

const LIMITS: BrowserNodeLimits = {
  storageMb: 0,
  bandwidthMbps: 5,
  processingEnabled: false,
  storageEnabled: false,
};

const OWNER = "owner-continuity";
const NOW = Date.parse("2026-12-30T12:00:00.000Z");
const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
});

async function waitFor(
  predicate: () => boolean,
  message = "condição de continuidade não atingida no prazo",
  timeoutMs = 3_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error(message);
}

function createHarness(options: {
  api: BrowserNodeApi;
  transportFactory: PeerTransportFactory;
  shared: Map<string, string>;
  capabilities?: BrowserCapabilities;
}) {
  const runtime = new BrowserNodeRuntime({
    api: options.api,
    store: new MemoryBrowserIdentityStore(),
    capabilities: options.capabilities ?? CAPABILITIES,
    now: () => NOW,
    runtimeVersion: "continuity-test-1",
    heartbeatIntervalMs: 3_600_000,
    renewWindowMs: 120_000,
    isVisible: () => true,
    transportFactory: options.transportFactory,
    networkPollIntervalMs: 5,
    networkReconnectBaseDelayMs: 10,
    networkMaxReconnectAttempts: 4,
    networkConnectTimeoutMs: 1_000,
    discoveryStore: new MemoryBrowserDiscoveryStore(),
    discoverySyncIntervalMs: 60_000,
    continuityTimeoutMs: 120,
    readSharedBody: async (path) => options.shared.get(path) ?? null,
    writeSharedBody: async (path, body) => {
      options.shared.set(path, body);
      return true;
    },
  });
  cleanups.push(() => runtime.dispose());
  return runtime;
}

async function setupPair() {
  const fake = createFakeBrowserNodeApi(() => NOW);
  const hub = new FakePeerHub();
  const sharedA = new Map<string, string>();
  const sharedB = new Map<string, string>();
  const a = createHarness({
    api: fake.api,
    transportFactory: hub.createFactory(),
    shared: sharedA,
  });
  const b = createHarness({
    api: fake.api,
    transportFactory: hub.createFactory(),
    shared: sharedB,
  });
  await a.bootstrap(OWNER);
  await b.bootstrap(OWNER);
  const snapshotA = await a.activate(OWNER, { displayName: "A", limits: LIMITS });
  const snapshotB = await b.activate(OWNER, { displayName: "B", limits: LIMITS });
  const nodeA = snapshotA.nodeId!;
  const nodeB = snapshotB.nodeId!;
  await a.connectPeer(nodeB);
  await waitFor(
    () =>
      a.getSnapshot().network.peers.some((peer) => peer.state === "connected") &&
      b
        .getSnapshot()
        .network.peers.some((peer) => peer.peerNodeId === nodeA && peer.state === "connected"),
    "handshake P2P não concluiu",
  );
  return { fake, hub, a, b, sharedA, sharedB, nodeA, nodeB };
}

const PROFILE = JSON.stringify({ id: "ana", name: "Ana" });

describe("BrowserNodeRuntime — continuidade do cache offline entre pares", () => {
  it("serve a leitura pública do cache compartilhado do par e regrava a cópia local", async () => {
    const { a, b, sharedA, sharedB } = await setupPair();
    expect(a.getSnapshot().continuity.active).toBe(true);
    expect(b.getSnapshot().continuity.active).toBe(true);
    sharedB.set("/users/ana", PROFILE);

    await expect(a.readPeerCachedBody("/users/ana")).resolves.toBe(PROFILE);
    expect(sharedA.get("/users/ana")).toBe(PROFILE);
    expect(b.getSnapshot().continuity).toMatchObject({
      active: true,
      requestsReceived: 1,
      servedToPeers: 1,
      misses: 0,
      lastErrorCode: null,
    });
    expect(a.getSnapshot().continuity).toMatchObject({
      servedFromPeers: 1,
      misses: 0,
      lastErrorCode: null,
    });

    // A segunda leitura usa a cópia local e não incomoda o par.
    await expect(a.readPeerCachedBody("/users/ana")).resolves.toBe(PROFILE);
    expect(b.getSnapshot().continuity.requestsReceived).toBe(1);
    expect(a.getSnapshot().continuity.servedFromPeers).toBe(1);
  });

  it("nunca compartilha rotas privadas e trata cache ausente ou corrompido como MISSING", async () => {
    const { a, b, sharedA, sharedB } = await setupPair();
    sharedB.set("/feed/public", "{corrompido");

    await expect(a.readPeerCachedBody("/me")).resolves.toBeNull();
    await expect(a.readPeerCachedBody("/feed")).resolves.toBeNull();
    expect(b.getSnapshot().continuity.requestsReceived).toBe(0);
    expect(sharedA.size).toBe(0);

    await expect(a.readPeerCachedBody("/users/nobody")).resolves.toBeNull();
    await expect(a.readPeerCachedBody("/feed/public")).resolves.toBeNull();
    expect(sharedA.has("/users/nobody")).toBe(false);
    expect(sharedA.has("/feed/public")).toBe(false);
    expect(a.getSnapshot().continuity.misses).toBe(2);
    expect(b.getSnapshot().continuity).toMatchObject({ servedToPeers: 0, misses: 2 });
  });

  it("pausa a continuidade com a rede e respeita suspensão/desativação", async () => {
    const { a, sharedA, sharedB } = await setupPair();
    sharedB.set("/users/ana", PROFILE);
    await expect(a.readPeerCachedBody("/users/ana")).resolves.toBe(PROFILE);

    a.suspend();
    expect(a.getSnapshot().continuity.active).toBe(false);
    sharedA.delete("/users/ana");
    await expect(a.readPeerCachedBody("/users/ana")).resolves.toBeNull();
    expect(a.getSnapshot().continuity.servedFromPeers).toBe(1);

    await a.bootstrap(OWNER);
    await waitFor(() => a.getSnapshot().continuity.active === true);

    await a.deactivate(OWNER);
    expect(a.getSnapshot().continuity.active).toBe(false);
    sharedA.delete("/users/ana");
    await expect(a.readPeerCachedBody("/users/ana")).resolves.toBeNull();
  });

  it("sem WebRTC a continuidade fica inativa e não tenta buscar pares", async () => {
    const fake = createFakeBrowserNodeApi(() => NOW);
    const shared = new Map<string, string>();
    const runtime = createHarness({
      api: fake.api,
      transportFactory: new FakePeerHub().unsupportedFactory(),
      shared,
      capabilities: { ...CAPABILITIES, webRtc: false },
    });
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { displayName: "Sem WebRTC", limits: LIMITS });
    expect(active.phase).toBe("active");
    expect(active.continuity.active).toBe(false);
    shared.set("/users/ana", PROFILE);
    await expect(runtime.readPeerCachedBody("/users/ana")).resolves.toBe(PROFILE);
    shared.delete("/users/ana");
    await expect(runtime.readPeerCachedBody("/users/ana")).resolves.toBeNull();
  });
});
