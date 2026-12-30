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

const OWNER = "owner-discovery";
const NOW = Date.parse("2026-12-30T12:00:00.000Z");
const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
});

async function waitFor(
  predicate: () => boolean,
  message = "condição de descoberta não atingida no prazo",
  timeoutMs = 3_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error(message);
}

async function waitForAsync(
  predicate: () => Promise<boolean>,
  message: string,
  timeoutMs = 3_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error(message);
}

function createRuntimeHarness(options: {
  api: BrowserNodeApi;
  transportFactory: PeerTransportFactory;
  capabilities?: BrowserCapabilities;
  visible?: () => boolean;
  identityStore?: MemoryBrowserIdentityStore;
  discoveryStore?: MemoryBrowserDiscoveryStore;
}) {
  const identityStore = options.identityStore ?? new MemoryBrowserIdentityStore();
  const discoveryStore = options.discoveryStore ?? new MemoryBrowserDiscoveryStore();
  const runtime = new BrowserNodeRuntime({
    api: options.api,
    store: identityStore,
    capabilities: options.capabilities ?? CAPABILITIES,
    now: () => NOW,
    runtimeVersion: "discovery-test-1",
    heartbeatIntervalMs: 3_600_000,
    renewWindowMs: 120_000,
    isVisible: options.visible ?? (() => true),
    securityStore: undefined,
    transportFactory: options.transportFactory,
    networkPollIntervalMs: 5,
    networkReconnectBaseDelayMs: 10,
    networkMaxReconnectAttempts: 4,
    networkConnectTimeoutMs: 1_000,
    discoveryStore,
    discoverySyncIntervalMs: 60_000,
    discoveryRequestTimeoutMs: 200,
    discoveryAnnounceTtlMs: 60_000,
  });
  cleanups.push(() => runtime.dispose());
  return { runtime, identityStore, discoveryStore };
}

async function setupPair(options: { visibleB?: () => boolean } = {}) {
  const fake = createFakeBrowserNodeApi(() => NOW);
  const hub = new FakePeerHub();
  const a = createRuntimeHarness({ api: fake.api, transportFactory: hub.createFactory() });
  const b = createRuntimeHarness({
    api: fake.api,
    transportFactory: hub.createFactory(),
    visible: options.visibleB,
  });
  await a.runtime.bootstrap(OWNER);
  await b.runtime.bootstrap(OWNER);
  const snapshotA = await a.runtime.activate(OWNER, { displayName: "A", limits: LIMITS });
  const snapshotB = await b.runtime.activate(OWNER, { displayName: "B", limits: LIMITS });
  const nodeA = snapshotA.nodeId!;
  const nodeB = snapshotB.nodeId!;
  await a.runtime.connectPeer(nodeB);
  await waitFor(
    () =>
      a.runtime.getSnapshot().network.peers.some((peer) => peer.state === "connected") &&
      b.runtime
        .getSnapshot()
        .network.peers.some((peer) => peer.peerNodeId === nodeA && peer.state === "connected"),
    "handshake P2P não concluiu",
  );
  return { fake, hub, a, b, nodeA, nodeB };
}

describe("BrowserNodeRuntime — etapa I (descoberta distribuída)", () => {
  it("anuncia e sincroniza o log replicado entre dois navegadores conectados", async () => {
    const { a, b, nodeA, nodeB } = await setupPair();
    await waitFor(
      () =>
        a.runtime.getSnapshot().discovery.knownNodes === 1 &&
        b.runtime.getSnapshot().discovery.knownNodes === 1,
      "anúncios de descoberta não se propagaram",
    );

    const peersOfA = a.runtime.listDiscoveredPeers();
    const peersOfB = b.runtime.listDiscoveredPeers();
    expect(peersOfA).toMatchObject([
      {
        nodeId: nodeB,
        displayName: "B",
        capabilities: CAPABILITIES,
        runtimeVersion: "discovery-test-1",
        version: 1,
      },
    ]);
    expect(peersOfB[0]).toMatchObject({ nodeId: nodeA, displayName: "A" });

    const snapshotA = a.runtime.getSnapshot().discovery;
    expect(snapshotA).toMatchObject({
      active: true,
      knownNodes: 1,
      reconciled: expect.any(Number),
      duplicates: expect.any(Number),
      conflicts: 0,
      rollbacks: 0,
      rejected: 0,
      lastErrorCode: null,
    });
    expect(snapshotA.trustedNodes).toBeGreaterThanOrEqual(2);
    expect(snapshotA.logsSent).toBeGreaterThan(0);
    expect(a.runtime.getSnapshot().discovery.logsReceived).toBeGreaterThan(0);

    await expect(a.runtime.syncDiscoveryWithPeer(nodeB)).resolves.toBeUndefined();
  });

  it("pausa a descoberta em suspensão/aba oculta e retoma com a participação ativa", async () => {
    let visibleB = true;
    const { a, b, nodeB } = await setupPair({ visibleB: () => visibleB });
    await waitFor(() => a.runtime.getSnapshot().discovery.knownNodes === 1);
    expect(b.runtime.getSnapshot().discovery.active).toBe(true);

    a.runtime.suspend();
    expect(a.runtime.getSnapshot().discovery.active).toBe(false);
    expect(a.runtime.getSnapshot().network.active).toBe(false);

    await a.runtime.bootstrap(OWNER);
    await waitFor(() => a.runtime.getSnapshot().discovery.active === true);

    visibleB = false;
    await b.runtime.bootstrap(OWNER);
    expect(b.runtime.getSnapshot().discovery.active).toBe(false);
    expect(b.runtime.getSnapshot().network.active).toBe(false);
    await expect(b.runtime.syncDiscoveryWithPeer(nodeB)).rejects.toBeTruthy();

    visibleB = true;
    await b.runtime.bootstrap(OWNER);
    await waitFor(() => b.runtime.getSnapshot().discovery.active === true);

    await a.runtime.deactivate(OWNER);
    expect(a.runtime.getSnapshot().discovery.active).toBe(false);
  });

  it("limpa o log e as âncoras locais na revogação e no descarte do dispositivo", async () => {
    const { a, nodeA } = await setupPair();
    await waitFor(() => a.runtime.getSnapshot().discovery.knownNodes === 1);
    await waitForAsync(
      async () => ((await a.discoveryStore.load(OWNER))?.entries.length ?? 0) > 0,
      "estado de descoberta não foi persistido",
    );

    await a.runtime.revoke(OWNER, nodeA);
    expect(a.runtime.getSnapshot().nodeId).toBeNull();
    expect(a.runtime.getSnapshot().discovery).toMatchObject({
      active: false,
      knownNodes: 0,
      trustedNodes: 0,
    });
    expect(a.runtime.listDiscoveredPeers()).toEqual([]);
    expect(await a.discoveryStore.load(OWNER)).toBeNull();

    const fresh = createRuntimeHarness({
      api: createFakeBrowserNodeApi(() => NOW).api,
      transportFactory: new FakePeerHub().createFactory(),
    });
    await fresh.runtime.bootstrap(OWNER);
    await fresh.runtime.activate(OWNER, { displayName: "C", limits: LIMITS });
    await fresh.runtime.discardLocal(OWNER);
    expect(fresh.runtime.getSnapshot().discovery.active).toBe(false);
    expect(await fresh.discoveryStore.load(OWNER)).toBeNull();
  });

  it("recarrega âncoras e log persistidos sem depender de nova conexão", async () => {
    const { fake, a, nodeB } = await setupPair();
    await waitFor(() => a.runtime.getSnapshot().discovery.knownNodes === 1);
    await waitForAsync(
      async () =>
        (await a.discoveryStore.load(OWNER))?.entries.some(
          (entry) => entry.body.nodeId === nodeB,
        ) === true,
      "estado de descoberta não foi persistido",
    );

    const restarted = createRuntimeHarness({
      api: fake.api,
      transportFactory: new FakePeerHub().unsupportedFactory(),
      identityStore: a.identityStore,
      discoveryStore: a.discoveryStore,
      capabilities: { ...CAPABILITIES, webRtc: false },
    });
    await restarted.runtime.bootstrap(OWNER);
    expect(restarted.runtime.listDiscoveredPeers().map((peer) => peer.nodeId)).toContain(nodeB);
  });

  it("sem WebRTC a identidade continua ativa e a descoberta fica inativa sem quebrar", async () => {
    const fake = createFakeBrowserNodeApi(() => NOW);
    const harness = createRuntimeHarness({
      api: fake.api,
      transportFactory: new FakePeerHub().unsupportedFactory(),
      capabilities: { ...CAPABILITIES, webRtc: false },
    });
    await harness.runtime.bootstrap(OWNER);
    const active = await harness.runtime.activate(OWNER, {
      displayName: "Sem WebRTC",
      limits: LIMITS,
    });
    expect(active.phase).toBe("active");
    expect(active.network.supported).toBe(false);
    expect(active.discovery.active).toBe(false);
    expect(harness.runtime.listDiscoveredPeers()).toEqual([]);
    await expect(harness.runtime.discoverPeers()).rejects.toMatchObject({
      code: "WEBRTC_UNSUPPORTED",
    });
    await expect(harness.runtime.syncDiscoveryWithPeer("nb_1")).rejects.toMatchObject({
      code: "WEBRTC_UNSUPPORTED",
    });
  });
});
