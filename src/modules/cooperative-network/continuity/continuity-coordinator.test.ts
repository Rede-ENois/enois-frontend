import type { GeneratedDeviceKey } from "@/types/application/cooperative-network/generated-device-key";
import { beforeAll, describe, expect, it } from "vitest";

import { generateDeviceKey } from "../identity/device-key";
import { ContinuityCoordinator } from "./continuity-coordinator";
import { createSignedContinuityMessage } from "./continuity-protocol";

const NOW = Date.parse("2026-12-30T12:00:00.000Z");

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
}

class TestNode {
  readonly connected = new Set<string>();
  readonly shared = new Map<string, string>();
  readonly scheduler = new ManualScheduler();
  readonly sent: Array<{ to: string; payload: string }> = [];
  readonly coordinator: ContinuityCoordinator;

  constructor(
    readonly hub: TestHub,
    readonly nodeId: string,
    readonly key: GeneratedDeviceKey,
  ) {
    this.coordinator = new ContinuityCoordinator({
      now: () => hub.now,
      schedule: this.scheduler.schedule,
      timeoutMs: 500,
      getLocal: () => ({ nodeId: this.nodeId, privateKey: this.key.privateKey }),
      getConnectedPeerIds: () => [...this.connected],
      getPeerJwk: (peerId) => hub.peerJwkFor(this, peerId),
      sendFrame: (peerId, payload) => hub.sendFrame(this, peerId, payload),
      readSharedBody: async (path) => this.shared.get(path) ?? null,
      writeSharedBody: async (path, body) => {
        this.shared.set(path, body);
        return true;
      },
    });
  }
}

class TestHub {
  now = NOW;
  readonly nodes = new Map<string, TestNode>();
  readonly queue: Array<{ from: string; to: string; payload: string }> = [];

  addNode(nodeId: string, key: GeneratedDeviceKey): TestNode {
    const node = new TestNode(this, nodeId, key);
    this.nodes.set(nodeId, node);
    node.coordinator.resume();
    return node;
  }

  connect(left: TestNode, right: TestNode): void {
    left.connected.add(right.nodeId);
    right.connected.add(left.nodeId);
  }

  peerJwkFor(node: TestNode, peerId: string) {
    if (!node.connected.has(peerId)) return null;
    return this.nodes.get(peerId)?.key.publicJwk ?? null;
  }

  sendFrame(from: TestNode, to: string, payload: string): boolean {
    if (!from.connected.has(to)) return false;
    from.sent.push({ to, payload });
    this.queue.push({ from: from.nodeId, to, payload });
    return true;
  }

  async drain(): Promise<void> {
    let idle = 0;
    for (let round = 0; round < 400; round += 1) {
      const message = this.queue.shift();
      if (message) {
        idle = 0;
        const target = this.nodes.get(message.to);
        if (!target) throw new Error(`destino ausente: ${message.to}`);
        await target.coordinator.handleFrame(message.from, message.payload);
        continue;
      }
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (this.queue.length === 0) {
        idle += 1;
        if (idle >= 2) return;
      }
    }
    throw new Error("fila de continuidade não esvaziou");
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
  };
});

const PROFILE = JSON.stringify({ id: "ana", name: "Ana", bio: "Olá" });

describe("ContinuityCoordinator — cache público entre pares", () => {
  it("entrega a leitura pública guardada no cache compartilhado do par e regrava no solicitante", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a);
    const b = hub.addNode("node-b", keys.b);
    hub.connect(a, b);
    b.shared.set("/users/ana", PROFILE);

    const pending = a.coordinator.fetchSharedFromPeers("/users/ana");
    await hub.drain();
    await expect(pending).resolves.toBe(PROFILE);
    expect(a.shared.get("/users/ana")).toBe(PROFILE);
    expect(a.coordinator.getSnapshot()).toMatchObject({
      active: true,
      servedFromPeers: 1,
      misses: 0,
      lastErrorCode: null,
    });
    expect(b.coordinator.getSnapshot()).toMatchObject({
      requestsReceived: 1,
      servedToPeers: 1,
      misses: 0,
    });
    expect(b.shared.has("/feed/public")).toBe(false);
    hub.dispose();
  });

  it("escolhe a primeira resposta OK entre pares conectados e devolve null quando ninguém tem", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a);
    const b = hub.addNode("node-b", keys.b);
    const c = hub.addNode("node-c", keys.c);
    hub.connect(a, b);
    hub.connect(a, c);
    b.shared.set("/feed/public", JSON.stringify({ items: [1] }));

    const found = a.coordinator.fetchSharedFromPeers("/feed/public");
    await hub.drain();
    await expect(found).resolves.toBe(JSON.stringify({ items: [1] }));
    expect(a.coordinator.getSnapshot().servedFromPeers).toBe(1);
    expect(
      b.coordinator.getSnapshot().servedToPeers + c.coordinator.getSnapshot().servedToPeers,
    ).toBe(1);
    expect(b.coordinator.getSnapshot().misses + c.coordinator.getSnapshot().misses).toBe(1);

    const missing = a.coordinator.fetchSharedFromPeers("/users/nobody");
    await hub.drain();
    await expect(missing).resolves.toBeNull();
    expect(a.coordinator.getSnapshot().misses).toBe(1);

    hub.dispose();
  });

  it("não compartilha rotas privadas: pedido local recusa e quadro forjado com rota privada é rejeitado", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a);
    const b = hub.addNode("node-b", keys.b);
    hub.connect(a, b);

    await expect(a.coordinator.requestFromPeer("node-b", "/me")).rejects.toMatchObject({
      code: "CONTINUITY_PATH_FORBIDDEN",
    });
    await expect(a.coordinator.fetchSharedFromPeers("/feed")).resolves.toBeNull();
    expect(a.sent).toHaveLength(0);

    // Envelope bem formado, mas com path privado no corpo: o parser do receptor recusa antes de
    // qualquer leitura de cache.
    const raw = await createSignedContinuityMessage({
      privateKey: keys.a.privateKey,
      type: "CACHE_REQUEST",
      requestId: "cc_private_0000001",
      fromNodeId: "node-a",
      toNodeId: "node-b",
      issuedAt: NOW,
      path: "/feed/public",
    });
    const forged = JSON.parse(raw) as { body: Record<string, unknown> };
    forged.body.path = "/me";
    await b.coordinator.handleFrame("node-a", JSON.stringify(forged));
    expect(b.coordinator.getSnapshot()).toMatchObject({
      rejected: 1,
      lastErrorCode: "CONTINUITY_PATH_FORBIDDEN",
    });
    hub.dispose();
  });

  it("rejeita par não autorizado, assinatura inválida e replay do mesmo pedido", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a);
    const b = hub.addNode("node-b", keys.b);
    hub.connect(a, b);
    b.shared.set("/users/ana", PROFILE);

    const first = a.coordinator.requestFromPeer("node-b", "/users/ana");
    await hub.drain();
    await expect(first).resolves.toBe(PROFILE);
    const raw = a.sent[0].payload;
    await b.coordinator.handleFrame("node-a", raw);
    expect(b.coordinator.getSnapshot()).toMatchObject({
      rejected: 1,
      lastErrorCode: "CONTINUITY_REPLAY",
    });

    await b.coordinator.handleFrame("node-x", "{}");
    expect(b.coordinator.getSnapshot().lastErrorCode).toBe("CONTINUITY_PEER_UNAUTHORIZED");

    const wrongSignature = await createSignedContinuityMessage({
      privateKey: keys.c.privateKey,
      type: "CACHE_REQUEST",
      requestId: "cc_wrong_sig_0000001",
      fromNodeId: "node-a",
      toNodeId: "node-b",
      issuedAt: NOW,
      path: "/users/ana",
    });
    await b.coordinator.handleFrame("node-a", wrongSignature);
    expect(b.coordinator.getSnapshot().lastErrorCode).toBe("CONTINUITY_SIGNATURE_INVALID");
    expect(b.coordinator.getSnapshot().rejected).toBeGreaterThanOrEqual(3);
    hub.dispose();
  });

  it("não serve cache corrompido e responde MISSING ao par", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a);
    const b = hub.addNode("node-b", keys.b);
    hub.connect(a, b);
    b.shared.set("/users/ana", "{corrompido");

    const pending = a.coordinator.requestFromPeer("node-b", "/users/ana");
    await hub.drain();
    await expect(pending).resolves.toBeNull();
    expect(b.coordinator.getSnapshot()).toMatchObject({ servedToPeers: 0, misses: 1 });
    expect(a.coordinator.getSnapshot().servedFromPeers).toBe(0);
    hub.dispose();
  });

  it("trata timeout, pausa com pendência e ausência de pares", async () => {
    const hub = new TestHub();
    const a = hub.addNode("node-a", keys.a);
    const b = hub.addNode("node-b", keys.b);
    expect(await a.coordinator.fetchSharedFromPeers("/users/ana")).toBeNull();
    hub.connect(a, b);
    b.shared.set("/users/ana", PROFILE);

    const timedOut = a.coordinator.requestFromPeer("node-b", "/users/ana").then(
      () => null,
      (error: unknown) => error,
    );
    expect(a.scheduler.fire(500)).toBe(1);
    expect(await timedOut).toMatchObject({ code: "CONTINUITY_TIMEOUT" });
    expect(a.coordinator.getSnapshot().lastErrorCode).toBe("CONTINUITY_TIMEOUT");

    const raw = a.sent[0]?.payload ?? "";
    b.coordinator.pause();
    await b.coordinator.handleFrame("node-a", raw);
    expect(b.coordinator.getSnapshot().rejected).toBe(0);
    b.coordinator.resume();

    a.coordinator.pause();
    expect(a.coordinator.isActive()).toBe(false);
    expect(
      await a.coordinator.requestFromPeer("node-b", "/users/ana").then(
        () => null,
        (error: unknown) => error,
      ),
    ).toMatchObject({ code: "CONTINUITY_INACTIVE" });
    expect(await a.coordinator.fetchSharedFromPeers("/users/ana")).toBeNull();

    a.coordinator.resume();
    const pending = a.coordinator.requestFromPeer("node-b", "/users/ana").then(
      () => null,
      (error: unknown) => error,
    );
    a.coordinator.pause();
    expect(await pending).toMatchObject({ code: "CONTINUITY_INACTIVE" });
    hub.dispose();
  });
});
