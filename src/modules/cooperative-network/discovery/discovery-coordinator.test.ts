import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";
import type { BrowserDiscoveryStore } from "@/types/application/cooperative-network/browser-discovery-store";
import type { DiscoveryStoreState } from "@/types/application/cooperative-network/discovery-store-state";
import type { DiscoveryTrustedPeer } from "@/types/application/cooperative-network/discovery-trusted-peer";
import type { GeneratedDeviceKey } from "@/types/application/cooperative-network/generated-device-key";
import type { SignedDiscoveryEntry } from "@/types/application/cooperative-network/signed-discovery-entry";
import { beforeAll, describe, expect, it } from "vitest";

import { generateDeviceKey } from "../identity/device-key";
import { DiscoveryCoordinator } from "./discovery-coordinator";
import { createSignedDiscoveryEntry, createSignedDiscoveryMessage } from "./discovery-protocol";
import { MemoryBrowserDiscoveryStore } from "./memory-discovery-store";

const NOW = Date.parse("2026-12-30T12:00:00.000Z");
const CAPABILITIES: BrowserCapabilities = {
  webCrypto: true,
  indexedDb: true,
  opfs: false,
  webRtc: true,
  webWorker: true,
  wasm: false,
};

class ManualScheduler {
  private readonly timers: Array<{
    fn: () => void;
    ms: number;
    cancelled: boolean;
    fired: boolean;
  }> = [];

  schedule = (fn: () => void, ms: number): (() => void) => {
    const timer = { fn, ms, cancelled: false, fired: false };
    this.timers.push(timer);
    return () => {
      timer.cancelled = true;
    };
  };

  fire(ms: number): number {
    let count = 0;
    for (const timer of [...this.timers]) {
      if (timer.ms !== ms || timer.cancelled || timer.fired) continue;
      timer.fired = true;
      timer.fn();
      count += 1;
    }
    return count;
  }

  pending(ms: number): number {
    return this.timers.filter((timer) => timer.ms === ms && !timer.cancelled && !timer.fired)
      .length;
  }
}

class TestNode {
  readonly connected = new Set<string>();
  readonly scheduler = new ManualScheduler();
  readonly store: BrowserDiscoveryStore;
  readonly coordinator: DiscoveryCoordinator;
  active = true;

  constructor(
    readonly hub: TestHub,
    readonly nodeId: string,
    readonly key: GeneratedDeviceKey,
    readonly displayName: string,
    options: {
      store?: BrowserDiscoveryStore;
      syncIntervalMs?: number;
      requestTimeoutMs?: number;
      announceTtlMs?: number;
      scheduler?: ManualScheduler;
    } = {},
  ) {
    this.store = options.store ?? new MemoryBrowserDiscoveryStore();
    if (options.scheduler) this.scheduler = options.scheduler;
    this.coordinator = new DiscoveryCoordinator({
      now: () => hub.now,
      schedule: this.scheduler.schedule,
      syncIntervalMs: options.syncIntervalMs ?? 60_000,
      requestTimeoutMs: options.requestTimeoutMs ?? 500,
      announceTtlMs: options.announceTtlMs ?? 60_000,
      getLocal: () =>
        this.active
          ? {
              identity: {
                nodeId: this.nodeId,
                privateKey: this.key.privateKey,
                publicJwk: this.key.publicJwk,
                thumbprint: this.key.thumbprint,
              },
              displayName: this.displayName,
              runtimeVersion: "test-1",
              capabilities: CAPABILITIES,
            }
          : null,
      getConnectedPeerIds: () => [...this.connected],
      getPeerJwk: (peerId) => hub.peerJwkFor(this, peerId),
      sendFrame: (peerId, payload) => hub.sendFrame(this, peerId, payload),
      store: this.store,
    });
  }
}

class TestHub {
  now = NOW;
  readonly nodes = new Map<string, TestNode>();
  readonly queue: Array<{ from: string; to: string; payload: string }> = [];

  addNode(
    nodeId: string,
    key: GeneratedDeviceKey,
    displayName = nodeId,
    options: ConstructorParameters<typeof TestNode>[4] = {},
  ): TestNode {
    const node = new TestNode(this, nodeId, key, displayName, options);
    this.nodes.set(nodeId, node);
    node.coordinator.resume();
    return node;
  }

  connect(left: TestNode, right: TestNode): void {
    left.connected.add(right.nodeId);
    right.connected.add(left.nodeId);
  }

  disconnect(left: TestNode, right: TestNode): void {
    left.connected.delete(right.nodeId);
    right.connected.delete(left.nodeId);
  }

  peerJwkFor(node: TestNode, peerId: string) {
    if (!node.connected.has(peerId)) return null;
    return this.nodes.get(peerId)?.key.publicJwk ?? null;
  }

  sendFrame(from: TestNode, to: string, payload: string): boolean {
    if (!from.connected.has(to)) return false;
    this.queue.push({ from: from.nodeId, to, payload });
    return true;
  }

  async drain(): Promise<void> {
    let idleRounds = 0;
    for (let round = 0; round < 400; round += 1) {
      const message = this.queue.shift();
      if (message) {
        idleRounds = 0;
        const target = this.nodes.get(message.to);
        if (!target) throw new Error(`destino ausente: ${message.to}`);
        await target.coordinator.handleFrame(message.from, message.payload);
        continue;
      }
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (this.queue.length === 0) {
        idleRounds += 1;
        if (idleRounds >= 2) return;
      }
    }
    throw new Error("fila de quadros de descoberta não esvaziou");
  }

  dispose(): void {
    for (const node of this.nodes.values()) node.coordinator.dispose();
  }
}

let keys: Record<string, GeneratedDeviceKey>;

beforeAll(async () => {
  keys = {
    a: await generateDeviceKey(),
    b: await generateDeviceKey(),
    c: await generateDeviceKey(),
    d: await generateDeviceKey(),
  };
});

function memoryStoreWithState(state: DiscoveryStoreState): BrowserDiscoveryStore {
  return {
    load: async () => state,
    save: async () => undefined,
    clear: async () => undefined,
  };
}

describe("DiscoveryCoordinator — log replicado e reconciliação (etapa I)", () => {
  it("anuncia para o par conectado e replica a entrada assinada", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a, "Alice");
    const b = hub.addNode("node-b", keys.b, "Bob");
    hub.connect(a, b);

    const entry = await a.coordinator.announce();
    await hub.drain();

    expect(b.coordinator.getEntry("node-a")?.id).toBe(entry.id);
    expect(b.coordinator.listPeers()).toEqual([
      {
        nodeId: "node-a",
        displayName: "Alice",
        capabilities: CAPABILITIES,
        runtimeVersion: "test-1",
        version: 1,
        issuedAt: NOW,
        expiresAt: NOW + 60_000,
      },
    ]);
    expect(a.coordinator.getSnapshot().logsSent).toBeGreaterThan(0);
    expect(b.coordinator.getSnapshot()).toMatchObject({
      knownNodes: 1,
      reconciled: 1,
      lastErrorCode: null,
    });
    hub.dispose();
  });

  it("replica log de terceiro sem novo contato com o terceiro e exige âncora confiável", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a, "Alice");
    const b = hub.addNode("node-b", keys.b, "Bob");
    const c = hub.addNode("node-c", keys.c, "Carol");
    const d = hub.addNode("node-d", keys.d, "Davi");
    hub.connect(a, c);
    await c.coordinator.announce();
    await hub.drain();
    expect(a.coordinator.getEntry("node-c")).not.toBeNull();
    hub.disconnect(a, c);

    // B conhece a chave de C pelo diretório; D não conhece.
    await b.coordinator.rememberTrustedPeer({
      nodeId: "node-c",
      publicKey: keys.c.publicJwk,
      keyThumbprint: keys.c.thumbprint,
    });
    hub.connect(a, b);
    await a.coordinator.announce();
    await b.coordinator.announce();
    await hub.drain();
    const sync = b.coordinator.syncWithPeer("node-a");
    await hub.drain();
    await sync;

    expect(b.coordinator.listPeers().map((peer) => peer.nodeId)).toEqual(["node-a", "node-c"]);
    expect(b.coordinator.getSnapshot().knownNodes).toBe(2);

    hub.connect(b, d);
    const bSync = b.coordinator.syncWithPeer(d.nodeId).then(
      () => null,
      (error: unknown) => error,
    );
    await hub.drain();
    expect(await bSync).toBeNull();
    const dSync = d.coordinator.syncWithPeer(b.nodeId);
    await hub.drain();
    await dSync;
    expect(d.coordinator.listPeers().map((peer) => peer.nodeId)).toEqual(["node-b"]);
    expect(d.coordinator.getSnapshot().rejected).toBeGreaterThanOrEqual(2);
    expect(d.coordinator.getSnapshot().lastErrorCode).toBe("DISCOVERY_UNTRUSTED_KEY");
    hub.dispose();
  });

  it("bloqueia rollback de versão já reconciliada", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a, "Alice");
    const b = hub.addNode("node-b", keys.b, "Bob");
    hub.connect(a, b);

    const stale = await createSignedDiscoveryEntry({
      privateKey: keys.a.privateKey,
      nodeId: "node-a",
      version: 1,
      kind: "ANNOUNCE",
      issuedAt: NOW,
      displayName: "Alice",
      publicKey: keys.a.publicJwk,
      keyThumbprint: keys.a.thumbprint,
      capabilities: CAPABILITIES,
      runtimeVersion: "test-1",
    });
    for (let i = 0; i < 3; i += 1) await a.coordinator.announce();
    await hub.drain();
    expect(b.coordinator.getEntry("node-a")?.body.version).toBe(3);

    const rollbackRaw = await createSignedDiscoveryMessage({
      privateKey: keys.a.privateKey,
      type: "ANNOUNCE",
      requestId: `dc_rollback_${Date.now()}_1`,
      fromNodeId: "node-a",
      toNodeId: "node-b",
      issuedAt: NOW,
      entries: [stale],
    });
    await b.coordinator.handleFrame("node-a", rollbackRaw);
    expect(b.coordinator.getEntry("node-a")?.body.version).toBe(3);
    expect(b.coordinator.getSnapshot()).toMatchObject({
      rollbacks: 1,
      lastErrorCode: "DISCOVERY_ROLLBACK",
    });
    hub.dispose();
  });

  it("reconcilia duplicata e equivocação de forma determinística, independente da ordem", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a, "Alice");
    const b = hub.addNode("node-b", keys.b, "Bob");
    const c = hub.addNode("node-c", keys.c, "Carol");
    hub.connect(a, b);
    hub.connect(a, c);

    const first = await createSignedDiscoveryEntry({
      privateKey: keys.a.privateKey,
      nodeId: "node-a",
      version: 7,
      kind: "ANNOUNCE",
      issuedAt: NOW,
      displayName: "Alice Um",
      publicKey: keys.a.publicJwk,
      keyThumbprint: keys.a.thumbprint,
      capabilities: CAPABILITIES,
      runtimeVersion: "test-1",
    });
    const second = await createSignedDiscoveryEntry({
      privateKey: keys.a.privateKey,
      nodeId: "node-a",
      version: 7,
      kind: "ANNOUNCE",
      issuedAt: NOW,
      displayName: "Alice Dois",
      publicKey: keys.a.publicJwk,
      keyThumbprint: keys.a.thumbprint,
      capabilities: CAPABILITIES,
      runtimeVersion: "test-1",
    });
    expect(first.id).not.toBe(second.id);
    const winner = first.id < second.id ? first : second;

    async function deliver(target: TestNode, entry: typeof first, suffix: string) {
      const raw = await createSignedDiscoveryMessage({
        privateKey: keys.a.privateKey,
        type: "ANNOUNCE",
        requestId: `dc_equiv_${target.nodeId}_${suffix}_${entry.id.slice(0, 6)}`,
        fromNodeId: "node-a",
        toNodeId: target.nodeId,
        issuedAt: NOW,
        entries: [entry],
      });
      await target.coordinator.handleFrame("node-a", raw);
    }

    await deliver(b, second, "1");
    await deliver(b, first, "2");
    await deliver(c, first, "1");
    await deliver(c, second, "2");

    expect(b.coordinator.getEntry("node-a")?.id).toBe(winner.id);
    expect(c.coordinator.getEntry("node-a")?.id).toBe(winner.id);
    expect(b.coordinator.getSnapshot().conflicts).toBe(1);
    expect(c.coordinator.getSnapshot().conflicts).toBe(1);

    await deliver(b, winner, "3");
    expect(b.coordinator.getSnapshot().duplicates).toBe(1);
    expect(b.coordinator.getEntry("node-a")?.id).toBe(winner.id);
    hub.dispose();
  });

  it("trata revogação como terminal e remove o dispositivo dos anúncios ativos", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a, "Alice");
    const b = hub.addNode("node-b", keys.b, "Bob");
    hub.connect(a, b);
    await a.coordinator.announce();
    await hub.drain();
    expect(b.coordinator.listPeers().map((peer) => peer.nodeId)).toEqual(["node-a"]);

    const revoke = await createSignedDiscoveryEntry({
      privateKey: keys.a.privateKey,
      nodeId: "node-a",
      version: 5,
      kind: "REVOKE",
      issuedAt: NOW,
    });
    await b.coordinator.handleFrame(
      "node-a",
      await createSignedDiscoveryMessage({
        privateKey: keys.a.privateKey,
        type: "ANNOUNCE",
        requestId: "dc_revoke_0000001",
        fromNodeId: "node-a",
        toNodeId: "node-b",
        issuedAt: NOW,
        entries: [revoke],
      }),
    );
    expect(b.coordinator.listPeers()).toEqual([]);
    expect(b.coordinator.getSnapshot().knownNodes).toBe(0);

    const later = await createSignedDiscoveryEntry({
      privateKey: keys.a.privateKey,
      nodeId: "node-a",
      version: 6,
      kind: "ANNOUNCE",
      issuedAt: NOW,
      displayName: "Alice",
      publicKey: keys.a.publicJwk,
      keyThumbprint: keys.a.thumbprint,
      capabilities: CAPABILITIES,
      runtimeVersion: "test-1",
    });
    await b.coordinator.handleFrame(
      "node-a",
      await createSignedDiscoveryMessage({
        privateKey: keys.a.privateKey,
        type: "ANNOUNCE",
        requestId: "dc_revoke_0000002",
        fromNodeId: "node-a",
        toNodeId: "node-b",
        issuedAt: NOW,
        entries: [later],
      }),
    );
    expect(b.coordinator.getEntry("node-a")?.body.kind).toBe("REVOKE");
    expect(b.coordinator.getSnapshot()).toMatchObject({
      rejected: 1,
      lastErrorCode: "DISCOVERY_REVOKED",
    });
    hub.dispose();
  });

  it("rejeita replay de envelope, par não autorizado e assinatura inválida", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a, "Alice");
    const b = hub.addNode("node-b", keys.b, "Bob");
    hub.connect(a, b);
    const entry = await a.coordinator.announce();
    const raw = hub.queue[0]?.payload;
    expect(raw).toBeTruthy();
    await hub.drain();
    await b.coordinator.handleFrame("node-a", raw!);
    expect(b.coordinator.getSnapshot().lastErrorCode).toBe("DISCOVERY_REPLAY");

    await b.coordinator.handleFrame("node-x", "{}");
    expect(b.coordinator.getSnapshot().lastErrorCode).toBe("DISCOVERY_PEER_UNAUTHORIZED");

    const forged = await createSignedDiscoveryMessage({
      privateKey: keys.c.privateKey,
      type: "ANNOUNCE",
      requestId: "dc_forged_0000001",
      fromNodeId: "node-a",
      toNodeId: "node-b",
      issuedAt: NOW,
      entries: [entry],
    });
    await b.coordinator.handleFrame("node-a", forged);
    expect(b.coordinator.getSnapshot().lastErrorCode).toBe("DISCOVERY_SIGNATURE_INVALID");
    expect(b.coordinator.getSnapshot().rejected).toBeGreaterThanOrEqual(3);
    hub.dispose();
  });

  it("pausa ignora quadros, rejeita sincronização e aplica timeout do pedido", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a, "Alice");
    const b = hub.addNode("node-b", keys.b, "Bob");
    hub.connect(a, b);
    await a.coordinator.announce();
    const raw = hub.queue.shift()?.payload ?? "";
    expect(b.coordinator.isActive()).toBe(true);

    const syncError = b.coordinator.syncWithPeer("node-a").then(
      () => null,
      (error: unknown) => error,
    );
    expect(b.scheduler.fire(500)).toBe(1);
    expect(await syncError).toMatchObject({ code: "DISCOVERY_TIMEOUT" });
    expect(b.coordinator.getSnapshot().lastErrorCode).toBe("DISCOVERY_TIMEOUT");

    b.coordinator.pause();
    await b.coordinator.handleFrame("node-a", raw);
    expect(b.coordinator.getSnapshot().rejected).toBe(0);
    expect(
      await b.coordinator.syncWithPeer("node-a").then(
        () => null,
        (error: unknown) => error,
      ),
    ).toMatchObject({ code: "DISCOVERY_INACTIVE" });

    b.coordinator.resume();
    const pending = b.coordinator.syncWithPeer("node-a").then(
      () => null,
      (error: unknown) => error,
    );
    b.coordinator.pause();
    expect(await pending).toMatchObject({ code: "DISCOVERY_INACTIVE" });
    hub.dispose();
  });

  it("persiste âncoras e cabeças no store e sobrevive a estado corrompido e store indisponível", async () => {
    const store = new MemoryBrowserDiscoveryStore();
    const hub = new TestHub();
    const b = hub.addNode("node-b", keys.b, "Bob", { store });
    await b.coordinator.load("owner-1");
    hub.connect(
      b,
      hub.addNode("node-a", keys.a, "Alice", { store: new MemoryBrowserDiscoveryStore() }),
    );
    const a = hub.nodes.get("node-a")!;
    await a.coordinator.announce();
    await b.coordinator.runSync();
    await hub.drain();
    await b.coordinator.flush();

    const saved = await store.load("owner-1");
    expect(saved?.entries.map((entry) => entry.body.nodeId).sort()).toEqual(["node-a", "node-b"]);
    expect(saved?.trusted.map((peer) => peer.nodeId).sort()).toEqual(["node-a", "node-b"]);

    const b2 = hub.addNode("node-b2", keys.b, "Bob", { store });
    b2.coordinator.pause();
    await b2.coordinator.load("owner-1");
    expect(b2.coordinator.getEntry("node-a")?.body.version).toBe(1);
    expect(b2.coordinator.getSnapshot().trustedNodes).toBeGreaterThanOrEqual(1);

    const corrupted = await createSignedDiscoveryEntry({
      privateKey: keys.a.privateKey,
      nodeId: "node-a",
      version: 1,
      kind: "ANNOUNCE",
      issuedAt: NOW,
      displayName: "Alice",
      publicKey: keys.a.publicJwk,
      keyThumbprint: keys.a.thumbprint,
      capabilities: CAPABILITIES,
      runtimeVersion: "test-1",
    });
    const corruptedStore = memoryStoreWithState({
      version: 1,
      trusted: [
        { nodeId: "node-a", publicKey: keys.a.publicJwk, keyThumbprint: keys.a.thumbprint },
      ],
      entries: [{ ...corrupted, id: "A".repeat(43) }],
      updatedAt: NOW,
    });
    const b3 = hub.addNode("node-b3", keys.b, "Bob", { store: corruptedStore });
    b3.coordinator.pause();
    await b3.coordinator.load("owner-2");
    expect(b3.coordinator.getEntry("node-a")).toBeNull();
    expect(b3.coordinator.getSnapshot().rejected).toBeGreaterThanOrEqual(1);

    const failingStore: BrowserDiscoveryStore = {
      load: async () => {
        throw new Error("bloqueado");
      },
      save: async () => {
        throw new Error("cota");
      },
      clear: async () => {
        throw new Error("bloqueado");
      },
    };
    const b4 = hub.addNode("node-b4", keys.b, "Bob", { store: failingStore });
    b4.coordinator.pause();
    await b4.coordinator.load("owner-3");
    expect(b4.coordinator.getSnapshot().lastErrorCode).toBe("DISCOVERY_STORE_UNAVAILABLE");
    b4.coordinator.resume();
    await expect(b4.coordinator.announce()).resolves.toMatchObject({
      body: { nodeId: "node-b4", kind: "ANNOUNCE" },
    });
    hub.dispose();
  });

  it("envia o log em lotes quando há mais de 16 entradas e replica todos os dispositivos", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a, "Alice");
    const entries: SignedDiscoveryEntry[] = [];
    const trusted: DiscoveryTrustedPeer[] = [];
    for (let index = 1; index <= 18; index += 1) {
      const nodeId = `peer-${String(index).padStart(2, "0")}`;
      entries.push(
        await createSignedDiscoveryEntry({
          privateKey: keys.a.privateKey,
          nodeId,
          version: 1,
          kind: "ANNOUNCE",
          issuedAt: NOW,
          displayName: `Peer ${index}`,
          publicKey: keys.a.publicJwk,
          keyThumbprint: keys.a.thumbprint,
          capabilities: CAPABILITIES,
          runtimeVersion: "test-1",
        }),
      );
      trusted.push({ nodeId, publicKey: keys.a.publicJwk, keyThumbprint: keys.a.thumbprint });
      await a.coordinator.rememberTrustedPeer({
        nodeId,
        publicKey: keys.a.publicJwk,
        keyThumbprint: keys.a.thumbprint,
      });
    }
    const b = hub.addNode("node-b", keys.b, "Bob", {
      store: memoryStoreWithState({ version: 1, trusted, entries, updatedAt: NOW }),
    });
    b.coordinator.pause();
    await b.coordinator.load("owner-log-batches");
    b.coordinator.resume();
    hub.connect(a, b);

    const sync = a.coordinator.syncWithPeer("node-b");
    await hub.drain();
    await sync;

    // 18 entradas + o anúncio do próprio Bob = 19 entradas em dois lotes (16 + 3).
    expect(b.coordinator.getSnapshot().logsSent).toBe(2);
    for (let index = 1; index <= 18; index += 1) {
      const nodeId = `peer-${String(index).padStart(2, "0")}`;
      expect(a.coordinator.getEntry(nodeId)?.body.displayName).toBe(`Peer ${index}`);
    }
    expect(a.coordinator.getEntry("node-b")?.body.displayName).toBe("Bob");
    hub.dispose();
  });

  it("expira anúncios e não conta nós vencidos; sem pares o nó só mantém o próprio anúncio", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a, "Alice", { announceTtlMs: 60_000 });
    const b = hub.addNode("node-b", keys.b, "Bob", { announceTtlMs: 60_000 });
    hub.connect(a, b);
    await a.coordinator.announce();
    await hub.drain();
    expect(b.coordinator.getSnapshot().knownNodes).toBe(1);

    hub.now = NOW + 60_001;
    expect(b.coordinator.listPeers()).toEqual([]);
    expect(b.coordinator.getSnapshot().knownNodes).toBe(0);
    await a.coordinator.runSync();
    await hub.drain();
    expect(b.coordinator.getEntry("node-a")?.body.version).toBe(2);
    expect(b.coordinator.getSnapshot().knownNodes).toBe(1);

    const lonely = hub.addNode("node-lonely", keys.c, "Solo");
    await lonely.coordinator.runSync();
    expect(lonely.coordinator.getEntry("node-lonely")?.body.version).toBe(1);
    expect(lonely.coordinator.getSnapshot().logsSent).toBe(0);
    expect(lonely.coordinator.listPeers()).toEqual([]);
    hub.dispose();
  });
});
