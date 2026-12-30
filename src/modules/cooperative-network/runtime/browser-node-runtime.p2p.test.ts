import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";
import type { BrowserNodeApi } from "@/types/application/cooperative-network/browser-node-api";
import type { BrowserNodeLimits } from "@/types/application/cooperative-network/browser-node-limits";
import type { BrowserSignalInput } from "@/types/application/cooperative-network/browser-signal-input";
import { afterEach, describe, expect, it } from "vitest";

import { generateDeviceKey } from "../identity/device-key";
import { MemoryBrowserIdentityStore } from "../identity/memory-identity-store";
import { createFakeBrowserNodeApi } from "../testing/fake-browser-node-api";
import { FakePeerHub } from "../testing/fake-peer-transport";
import { BrowserNodeRuntime } from "./browser-node-runtime";

const PEER_CAPABILITIES: BrowserCapabilities = {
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

const OWNER = "owner-p2p";
const NOW = Date.parse("2026-12-29T12:00:00.000Z");

const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
});

async function waitFor(
  predicate: () => boolean,
  message = "condição P2P não atingida no prazo",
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
  capabilities?: BrowserCapabilities;
  isVisible?: () => boolean;
  unsupportedTransport?: boolean;
}) {
  const runtime = new BrowserNodeRuntime({
    api: options.api,
    store: new MemoryBrowserIdentityStore(),
    capabilities: options.capabilities ?? PEER_CAPABILITIES,
    now: () => NOW,
    runtimeVersion: "p2p-test-1",
    heartbeatIntervalMs: 3_600_000,
    renewWindowMs: 120_000,
    isVisible: options.isVisible ?? (() => true),
    transportFactory: options.unsupportedTransport
      ? options.hub.unsupportedFactory()
      : options.hub.createFactory(),
    networkPollIntervalMs: 5,
    networkReconnectBaseDelayMs: 10,
    networkMaxReconnectAttempts: 4,
    networkConnectTimeoutMs: 1_000,
  });
  cleanups.push(() => runtime.dispose());
  return runtime;
}

async function setupPair() {
  const fake = createFakeBrowserNodeApi(() => NOW);
  const hub = new FakePeerHub();
  const sentSignals: BrowserSignalInput[] = [];
  const originalSend = fake.api.sendSignal.bind(fake.api);
  fake.api.sendSignal = async (token, input) => {
    sentSignals.push(input);
    return originalSend(token, input);
  };
  const a = createRuntime({ api: fake.api, hub });
  const b = createRuntime({ api: fake.api, hub });
  await a.bootstrap(OWNER);
  await b.bootstrap(OWNER);
  const snapshotA = await a.activate(OWNER, { displayName: "A", limits: LIMITS });
  const snapshotB = await b.activate(OWNER, { displayName: "B", limits: LIMITS });
  return {
    fake,
    hub,
    a,
    b,
    nodeA: snapshotA.nodeId!,
    nodeB: snapshotB.nodeId!,
    sentSignals,
  };
}

async function connectPair(pair: Awaited<ReturnType<typeof setupPair>>): Promise<void> {
  await pair.a.connectPeer(pair.nodeB);
  await waitFor(
    () =>
      pair.a.getSnapshot().network.peers.some((peer) => peer.state === "connected") &&
      pair.b
        .getSnapshot()
        .network.peers.some((peer) => peer.peerNodeId === pair.nodeA && peer.state === "connected"),
    "handshake P2P não concluiu dos dois lados",
  );
}

describe("BrowserNodeRuntime — etapa F (P2P WebRTC)", () => {
  it("sem WebRTC o runtime ativa normalmente mas a rede fica unsupported e recusa descoberta", async () => {
    const fake = createFakeBrowserNodeApi(() => NOW);
    const hub = new FakePeerHub();
    const runtime = createRuntime({
      api: fake.api,
      hub,
      capabilities: { ...PEER_CAPABILITIES, webRtc: false },
      unsupportedTransport: true,
    });
    await runtime.bootstrap(OWNER);

    const snapshot = await runtime.activate(OWNER, { limits: LIMITS });

    expect(snapshot.phase).toBe("active");
    expect(snapshot.network.supported).toBe(false);
    expect(snapshot.network.state).toBe("unsupported");
    expect(snapshot.network.active).toBe(false);
    await expect(runtime.discoverPeers()).rejects.toMatchObject({
      code: "WEBRTC_UNSUPPORTED",
    });
    await expect(runtime.connectPeer("nb_qualquer")).rejects.toMatchObject({
      code: "WEBRTC_UNSUPPORTED",
    });
  });

  it("recusa par desconhecido, par sem WebRTC, par sem heartbeat recente e chave adulterada", async () => {
    const pair = await setupPair();
    const { a, b, fake, hub, nodeB } = pair;

    await expect(a.connectPeer("nb_inexistente")).rejects.toMatchObject({
      code: "BROWSER_PEER_UNKNOWN",
    });

    const bNode = fake.state.nodes.get(nodeB)!;
    bNode.lastSeenAt = new Date(NOW - 10 * 60_000).toISOString();
    await expect(a.connectPeer(nodeB)).rejects.toMatchObject({
      code: "BROWSER_PEER_NOT_AUTHORIZED",
    });
    bNode.lastSeenAt = new Date(NOW).toISOString();

    const originalWebRtc = bNode.capabilities.webRtc;
    bNode.capabilities.webRtc = false;
    expect(await a.discoverPeers()).toEqual([]);
    await expect(a.connectPeer(nodeB)).rejects.toMatchObject({
      code: "BROWSER_PEER_UNSUPPORTED",
    });
    bNode.capabilities.webRtc = originalWebRtc;

    const rogue = await generateDeviceKey();
    const originalKey = fake.state.publicKeys.get(nodeB)!;
    fake.state.publicKeys.set(nodeB, rogue.publicJwk);
    await expect(a.connectPeer(nodeB)).rejects.toMatchObject({
      code: "PEER_NOT_AUTHORIZED",
    });
    fake.state.publicKeys.set(nodeB, originalKey);

    expect(hub.activeConnections()).toBe(0);
    expect(b.getSnapshot().phase).toBe("active");
  });

  it("descobre par autorizado, faz handshake mútuo e transfere quadros multiplexados direto", async () => {
    const pair = await setupPair();
    const { a, b, fake, hub, nodeA, nodeB, sentSignals } = pair;

    const peers = await a.discoverPeers();
    expect(peers).toHaveLength(1);
    expect(peers[0].nodeId).toBe(nodeB);
    expect(peers[0].capabilities.webRtc).toBe(true);
    expect(peers[0].publicKey).toEqual(b.getIdentityForTests()!.publicJwk);
    expect(peers[0].keyThumbprint).toBe(b.getIdentityForTests()!.thumbprint);
    expect(a.getSnapshot().network.discovered.map((peer) => peer.nodeId)).toEqual([nodeB]);

    const receivedByB: Array<{ from: string; channel: string; payload: string }> = [];
    const receivedByA: Array<{ from: string; channel: string; payload: string }> = [];
    b.onPeerFrame((from, channel, payload) => {
      if (channel !== "discovery") receivedByB.push({ from, channel, payload });
    });
    a.onPeerFrame((from, channel, payload) => {
      if (channel !== "discovery") receivedByA.push({ from, channel, payload });
    });

    await connectPair(pair);
    await waitFor(
      () =>
        a.getSnapshot().discovery.logsReceived >= 1 && b.getSnapshot().discovery.logsReceived >= 1,
      "troca inicial de descoberta não concluiu",
    );

    const linkA = a.getSnapshot().network.peers.find((peer) => peer.peerNodeId === nodeB)!;
    expect(linkA.state).toBe("connected");
    expect(linkA.path).toBe("direct");
    expect(a.getSnapshot().network.state).toBe("idle");
    expect(b.getSnapshot().network.peers[0].peerNodeId).toBe(nodeA);
    expect(hub.activeConnections()).toBe(2);
    const beforeA = a.getSnapshot().network;
    const beforeB = b.getSnapshot().network;

    expect(a.sendPeerFrame(nodeB, "control", "ping-controle")).toBe(true);
    expect(a.sendPeerFrame(nodeB, "execution", "tarefa-simulada")).toBe(true);
    expect(b.sendPeerFrame(nodeA, "storage", "fragmento")).toBe(true);
    await waitFor(() => receivedByB.length === 2 && receivedByA.length === 1);
    expect(receivedByB).toEqual([
      { from: nodeA, channel: "control", payload: "ping-controle" },
      { from: nodeA, channel: "execution", payload: "tarefa-simulada" },
    ]);
    expect(receivedByA).toEqual([{ from: nodeB, channel: "storage", payload: "fragmento" }]);

    const afterSendA = a.getSnapshot().network;
    const afterSendB = b.getSnapshot().network;
    expect(afterSendA.directMessages - beforeA.directMessages).toBe(2);
    expect(afterSendA.relayMessages - beforeA.relayMessages).toBe(0);
    expect(afterSendB.directMessages - beforeB.directMessages).toBe(1);
    expect(afterSendA.peers[0].sentMessages - beforeA.peers[0].sentMessages).toBe(2);
    expect(afterSendB.peers[0].receivedMessages - beforeB.peers[0].receivedMessages).toBe(2);
    expect(fake.calls).toEqual(
      expect.arrayContaining(["listPeers", "getPeer", "sendSignal", "pollSignals", "ackSignal"]),
    );
    expect(fake.state.signals.size).toBe(0);
    const carried = sentSignals.map((signal) => signal.payload).join("\n");
    expect(carried).not.toContain("tarefa-simulada");
    expect(carried).not.toContain("ping-controle");
  });

  it("cai para relay (TURN) quando o caminho selecionado não é direto e mede direto × relay", async () => {
    const pair = await setupPair();
    const { a, b, hub, nodeB } = pair;
    hub.path = "relay";
    const received: string[] = [];
    b.onPeerFrame((_from, channel, payload) => {
      if (channel !== "discovery") received.push(payload);
    });

    await connectPair(pair);
    await waitFor(
      () =>
        a.getSnapshot().discovery.logsReceived >= 1 && b.getSnapshot().discovery.logsReceived >= 1,
      "troca inicial de descoberta não concluiu",
    );
    expect(a.getSnapshot().network.peers[0].path).toBe("relay");
    expect(b.getSnapshot().network.peers[0].path).toBe("relay");
    const beforeA = a.getSnapshot().network;
    const beforeB = b.getSnapshot().network;

    expect(a.sendPeerFrame(nodeB, "control", "via-turn")).toBe(true);
    await waitFor(() => received.length === 1);
    const afterA = a.getSnapshot().network;
    expect(afterA.directMessages - beforeA.directMessages).toBe(0);
    expect(afterA.relayMessages - beforeA.relayMessages).toBe(1);
    expect(b.getSnapshot().network.relayMessages - beforeB.relayMessages).toBe(0);
  });

  it("desconectar pelo iniciador encerra a sessão e o respondente observa desconexão", async () => {
    const pair = await setupPair();
    const { a, b, hub, nodeA, nodeB } = pair;
    await connectPair(pair);

    a.disconnectPeer(nodeB);

    await waitFor(() =>
      b
        .getSnapshot()
        .network.peers.some((peer) => peer.peerNodeId === nodeA && peer.state === "disconnected"),
    );
    expect(a.getSnapshot().network.peers).toHaveLength(0);
    expect(hub.activeConnections()).toBe(0);
    expect(a.sendPeerFrame(nodeB, "control", "depois-de-fechar")).toBe(false);
  });

  it("reconecta com nova sessão depois de queda de rede e incrementa a métrica de reconexão", async () => {
    const pair = await setupPair();
    const { a, b, hub, nodeA, nodeB } = pair;
    await connectPair(pair);

    hub.dropConnections();
    await waitFor(
      () =>
        a
          .getSnapshot()
          .network.peers.some(
            (peer) =>
              peer.peerNodeId === nodeB && peer.state === "connected" && peer.reconnects === 1,
          ) &&
        b
          .getSnapshot()
          .network.peers.some((peer) => peer.peerNodeId === nodeA && peer.state === "connected"),
      "reconexão P2P não concluiu",
    );

    const received: string[] = [];
    b.onPeerFrame((_from, channel, payload) => {
      if (channel !== "discovery") received.push(payload);
    });
    expect(a.sendPeerFrame(nodeB, "control", "depois-da-queda")).toBe(true);
    await waitFor(() => received.length === 1);
    expect(received).toEqual(["depois-da-queda"]);
    expect(hub.activeConnections()).toBe(2);
  });

  it("suspender, ficar invisível, desativar ou revogar derruba a rede P2P e as sessões", async () => {
    const fake = createFakeBrowserNodeApi(() => NOW);
    const hub = new FakePeerHub();
    let visibleA = true;
    const a = createRuntime({ api: fake.api, hub, isVisible: () => visibleA });
    const b = createRuntime({ api: fake.api, hub });
    await a.bootstrap(OWNER);
    await b.bootstrap(OWNER);
    const snapshotA = await a.activate(OWNER, { displayName: "A", limits: LIMITS });
    const snapshotB = await b.activate(OWNER, { displayName: "B", limits: LIMITS });
    const pair = {
      fake,
      hub,
      a,
      b,
      nodeA: snapshotA.nodeId!,
      nodeB: snapshotB.nodeId!,
      sentSignals: [],
    };
    await connectPair(pair);

    a.suspend();
    expect(a.getSnapshot().network.active).toBe(false);
    expect(a.getSnapshot().network.peers).toHaveLength(0);
    await waitFor(() => hub.activeConnections() === 0);
    await expect(a.discoverPeers()).rejects.toMatchObject({ code: "NETWORK_INACTIVE" });

    await a.bootstrap(OWNER);
    expect(a.getSnapshot().network.active).toBe(true);
    await connectPair(pair);
    expect(hub.activeConnections()).toBe(2);

    visibleA = false;
    await a.bootstrap(OWNER);
    expect(a.getSnapshot().network.active).toBe(false);
    await expect(a.connectPeer(snapshotB.nodeId!)).rejects.toMatchObject({
      code: "NETWORK_INACTIVE",
    });
    visibleA = true;
    await a.bootstrap(OWNER);
    expect(a.getSnapshot().network.active).toBe(true);
    await connectPair(pair);

    await a.deactivate(OWNER);
    expect(a.getSnapshot().network.active).toBe(false);
    await waitFor(() => hub.activeConnections() === 0);

    await a.bootstrap(OWNER);
    await a.activate(OWNER, { displayName: "A", limits: LIMITS });
    await connectPair(pair);
    expect(hub.activeConnections()).toBe(2);
    await a.revoke(OWNER, a.getSnapshot().nodeId!);
    expect(a.getSnapshot().phase).toBe("inactive");
    expect(a.getSnapshot().network.active).toBe(false);
    await waitFor(() => hub.activeConnections() === 0);
  });
});
