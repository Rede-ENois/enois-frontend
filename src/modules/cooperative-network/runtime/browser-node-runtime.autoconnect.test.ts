import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";
import type { BrowserNodeApi } from "@/types/application/cooperative-network/browser-node-api";
import type { BrowserNodeLimits } from "@/types/application/cooperative-network/browser-node-limits";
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

const OWNER = "owner-auto-connect";
const NOW = Date.parse("2026-12-30T12:00:00.000Z");
const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
});

async function waitFor(
  predicate: () => boolean,
  message = "condição de conexão automática não atingida no prazo",
  timeoutMs = 3_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error(message);
}

function createRuntime(options: {
  api: BrowserNodeApi;
  hub: FakePeerHub;
  autoConnectPeers?: boolean;
  autoConnectIntervalMs?: number;
  autoConnectLimit?: number;
  autoConnectFallbackMs?: number;
}) {
  const runtime = new BrowserNodeRuntime({
    api: options.api,
    store: new MemoryBrowserIdentityStore(),
    capabilities: CAPABILITIES,
    now: () => NOW,
    runtimeVersion: "autoconnect-test-1",
    heartbeatIntervalMs: 3_600_000,
    renewWindowMs: 120_000,
    isVisible: () => true,
    transportFactory: options.hub.createFactory(),
    networkPollIntervalMs: 5,
    networkReconnectBaseDelayMs: 10,
    networkMaxReconnectAttempts: 4,
    networkConnectTimeoutMs: 1_000,
    discoveryStore: new MemoryBrowserDiscoveryStore(),
    discoverySyncIntervalMs: 60_000,
    autoConnectPeers: options.autoConnectPeers,
    autoConnectIntervalMs: options.autoConnectIntervalMs ?? 10,
    autoConnectLimit: options.autoConnectLimit,
    autoConnectFallbackMs: options.autoConnectFallbackMs ?? 20,
  });
  cleanups.push(() => runtime.dispose());
  return runtime;
}

async function activate(
  runtime: BrowserNodeRuntime,
  fake: ReturnType<typeof createFakeBrowserNodeApi>,
  displayName: string,
): Promise<string> {
  await runtime.bootstrap(OWNER);
  const snapshot = await runtime.activate(OWNER, { displayName, limits: LIMITS });
  void fake;
  return snapshot.nodeId!;
}

describe("BrowserNodeRuntime — conexão automática entre pares (P2P decente)", () => {
  it("conecta sozinho ao par autorizado mais recente e alimenta a descoberta", async () => {
    const fake = createFakeBrowserNodeApi(() => NOW);
    const hub = new FakePeerHub();
    const a = createRuntime({ api: fake.api, hub, autoConnectPeers: true, autoConnectLimit: 1 });
    const b = createRuntime({ api: fake.api, hub });
    const nodeA = await activate(a, fake, "A");
    const nodeB = await activate(b, fake, "B");
    expect(nodeA < nodeB).toBe(true);

    await waitFor(
      () =>
        a
          .getSnapshot()
          .network.peers.some((peer) => peer.peerNodeId === nodeB && peer.state === "connected") &&
        b
          .getSnapshot()
          .network.peers.some((peer) => peer.peerNodeId === nodeA && peer.state === "connected"),
      "conexão automática não concluiu",
    );
    expect(hub.activeConnections()).toBe(2);
    await waitFor(
      () =>
        a.getSnapshot().discovery.knownNodes === 1 && b.getSnapshot().discovery.knownNodes === 1,
      "descoberta não sincronizou pelo par conectado automaticamente",
    );
    expect(a.listDiscoveredPeers().map((peer) => peer.nodeId)).toEqual([nodeB]);
  });

  it("não duplica sessões quando os dois lados têm conexão automática ligada", async () => {
    const fake = createFakeBrowserNodeApi(() => NOW);
    const hub = new FakePeerHub();
    const a = createRuntime({ api: fake.api, hub, autoConnectPeers: true });
    const b = createRuntime({ api: fake.api, hub, autoConnectPeers: true });
    const nodeA = await activate(a, fake, "A");
    const nodeB = await activate(b, fake, "B");
    expect(nodeA < nodeB).toBe(true);

    await waitFor(
      () =>
        a
          .getSnapshot()
          .network.peers.some((peer) => peer.peerNodeId === nodeB && peer.state === "connected") &&
        b
          .getSnapshot()
          .network.peers.some((peer) => peer.peerNodeId === nodeA && peer.state === "connected"),
      "conexão automática mútua não concluiu",
    );
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(hub.activeConnections()).toBe(2);
    expect(a.getSnapshot().network.peers.filter((peer) => peer.state === "connected")).toHaveLength(
      1,
    );
    expect(b.getSnapshot().network.peers.filter((peer) => peer.state === "connected")).toHaveLength(
      1,
    );
  });

  it("respeita o limite de pares conectados e escolhe os mais recentes do diretório", async () => {
    const fake = createFakeBrowserNodeApi(() => NOW);
    const hub = new FakePeerHub();
    const a = createRuntime({ api: fake.api, hub, autoConnectPeers: true, autoConnectLimit: 1 });
    const b = createRuntime({ api: fake.api, hub });
    const c = createRuntime({ api: fake.api, hub });
    const nodeA = await activate(a, fake, "A");
    const nodeB = await activate(b, fake, "B");
    const nodeC = await activate(c, fake, "C");
    expect(nodeA < nodeB && nodeB < nodeC).toBe(true);

    await waitFor(() =>
      a
        .getSnapshot()
        .network.peers.some((peer) => peer.peerNodeId === nodeB && peer.state === "connected"),
    );
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(
      a
        .getSnapshot()
        .network.peers.filter((peer) => peer.state === "connected")
        .map((peer) => peer.peerNodeId),
    ).toEqual([nodeB]);
    // B e C não iniciaram nada (conexão automática desligada neles); B só aceitou a oferta de A.
    expect(
      b
        .getSnapshot()
        .network.peers.filter((peer) => peer.state === "connected")
        .map((peer) => peer.peerNodeId),
    ).toEqual([nodeA]);
    expect(c.getSnapshot().network.peers).toHaveLength(0);
  });

  it("nó de maior nodeId assume depois do fallback se o menor não tem conexão automática", async () => {
    const fake = createFakeBrowserNodeApi(() => NOW);
    const hub = new FakePeerHub();
    const menor = createRuntime({ api: fake.api, hub });
    const maior = createRuntime({
      api: fake.api,
      hub,
      autoConnectPeers: true,
      autoConnectLimit: 1,
      autoConnectFallbackMs: 25,
    });
    const nodeMenor = await activate(menor, fake, "Menor");
    const nodeMaior = await activate(maior, fake, "Maior");
    expect(nodeMenor < nodeMaior).toBe(true);

    await waitFor(
      () =>
        maior
          .getSnapshot()
          .network.peers.some(
            (peer) => peer.peerNodeId === nodeMenor && peer.state === "connected",
          ) &&
        menor
          .getSnapshot()
          .network.peers.some(
            (peer) => peer.peerNodeId === nodeMaior && peer.state === "connected",
          ),
      "fallback de conexão automática não concluiu",
    );
    expect(hub.activeConnections()).toBe(2);
  });

  it("para o ciclo ao suspender e não conecta com participação inativa", async () => {
    const fake = createFakeBrowserNodeApi(() => NOW);
    const hub = new FakePeerHub();
    const a = createRuntime({ api: fake.api, hub, autoConnectPeers: true, autoConnectLimit: 1 });
    const b = createRuntime({ api: fake.api, hub });
    await activate(a, fake, "A");
    await activate(b, fake, "B");
    await waitFor(() => a.getSnapshot().network.peers.some((peer) => peer.state === "connected"));

    a.suspend();
    const callsAtSuspend = fake.calls.filter((call) => call === "listPeers").length;
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(fake.calls.filter((call) => call === "listPeers")).toHaveLength(callsAtSuspend);

    await a.deactivate(OWNER);
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(a.getSnapshot().network.active).toBe(false);
    expect(fake.calls.filter((call) => call === "listPeers")).toHaveLength(callsAtSuspend);
  });
});
