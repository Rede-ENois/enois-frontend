import type { BrowserSignalKind } from "@/types/application/cooperative-network/browser-signal-kind";
import type { PeerPath } from "@/types/application/cooperative-network/peer-path";
import type { PeerRole } from "@/types/application/cooperative-network/peer-role";
import type { PeerTransportConnection } from "@/types/application/cooperative-network/peer-transport-connection";
import type { PeerTransportHandlers } from "@/types/application/cooperative-network/peer-transport-handlers";
import { describe, expect, it } from "vitest";

import { generateDeviceKey } from "../identity/device-key";
import { PeerLink } from "./peer-link";
import {
  createHelloMessage,
  decodeFrameObject,
  encodeFrame,
  parseWireObject,
  randomNonce,
  randomSessionId,
  verifyHelloObject,
} from "./wire";

const NOW = Date.parse("2026-12-29T12:00:00.000Z");
const SESSION_ID = "sess_1234567890abcdef";

class ScriptedConnection implements PeerTransportConnection {
  handlers: PeerTransportHandlers | null = null;
  sent: string[] = [];
  path: PeerPath = "direct";
  closed = false;

  setHandlers(handlers: PeerTransportHandlers): void {
    this.handlers = handlers;
  }

  async createOffer(): Promise<string> {
    return JSON.stringify({ type: "offer", sdp: "v=0 fake" });
  }

  async acceptOffer(): Promise<string> {
    return JSON.stringify({ type: "answer", sdp: "v=0 fake" });
  }

  async acceptAnswer(): Promise<void> {
    return undefined;
  }

  async addIceCandidate(): Promise<void> {
    return undefined;
  }

  send(text: string): boolean {
    this.sent.push(text);
    return true;
  }

  close(): void {
    this.closed = true;
  }

  async getPath(): Promise<PeerPath> {
    return this.path;
  }

  open(): void {
    this.handlers?.onOpen();
  }

  deliver(text: string): void {
    this.handlers?.onMessage(text);
  }
}

async function makeIdentity(nodeId: string) {
  const keys = await generateDeviceKey();
  return {
    nodeId,
    privateKey: keys.privateKey,
    publicJwk: keys.publicJwk,
    thumbprint: keys.thumbprint,
  };
}

async function waitFor(predicate: () => boolean, message = "prazo esgotado"): Promise<void> {
  const deadline = Date.now() + 2_000;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  throw new Error(message);
}

async function setupResponder() {
  const local = await makeIdentity("nb_local");
  const remote = await makeIdentity("nb_remote");
  const rogue = await makeIdentity("nb_rogue");
  const connection = new ScriptedConnection();
  const signals: Array<{ sessionId: string; kind: BrowserSignalKind; payload: string }> = [];
  const frames: Array<{ from: string; channel: string; payload: string }> = [];
  let changes = 0;
  const link = new PeerLink({
    peerNodeId: remote.nodeId,
    displayName: "Remoto",
    sessionId: SESSION_ID,
    role: "responder",
    remoteJwk: remote.publicJwk,
    remoteThumbprint: remote.thumbprint,
    local,
    now: () => NOW,
    sendSignal: async (input) => {
      signals.push(input);
    },
    createConnection: () => connection,
    onSessionChange: () => undefined,
    onChange: () => {
      changes += 1;
    },
    onFrame: (from, channel, payload) => frames.push({ from, channel, payload }),
    reconnectBaseDelayMs: 5,
    maxReconnectAttempts: 2,
    connectTimeoutMs: 1_000,
  });
  await link.handleSignal("OFFER", JSON.stringify({ type: "offer", sdp: "v=0 fake" }));
  connection.open();
  return { link, connection, signals, frames, local, remote, rogue, changes: () => changes };
}

describe("protocolo P2P (etapa F)", () => {
  it("valida sessão/nonce e faz roundtrip de quadros só nos canais da allowlist", () => {
    const sessionId = randomSessionId();
    expect(sessionId).toMatch(/^sess_[A-Za-z0-9_-]{24}$/);
    expect(randomNonce()).toMatch(/^[A-Za-z0-9_-]{24}$/);

    const raw = encodeFrame("execution", "tarefa");
    const record = parseWireObject(raw);
    expect(decodeFrameObject(record)).toEqual({ channel: "execution", payload: "tarefa" });

    expect(() => encodeFrame("admin" as never, "x")).toThrowError(
      expect.objectContaining({ code: "PEER_CHANNEL_INVALID" }),
    );
    expect(() => encodeFrame("control", "x".repeat(64 * 1024 + 1))).toThrowError(
      expect.objectContaining({ code: "PEER_FRAME_TOO_LARGE" }),
    );
    expect(() => parseWireObject("não-json")).toThrowError(
      expect.objectContaining({ code: "PEER_FRAME_INVALID" }),
    );
    expect(() => parseWireObject("[]")).toThrowError(
      expect.objectContaining({ code: "PEER_FRAME_INVALID" }),
    );
    expect(() =>
      decodeFrameObject({ v: 1, type: "FRAME", channel: "admin", payload: "x" }),
    ).toThrowError(expect.objectContaining({ code: "PEER_CHANNEL_INVALID" }));
    expect(() =>
      decodeFrameObject({ v: 1, type: "FRAME", channel: "control", payload: 42 }),
    ).toThrowError(expect.objectContaining({ code: "PEER_FRAME_INVALID" }));
  });

  it("verifica HELLO assinado: aceita o legítimo e recusa assinatura, chave, sessão ou horário inválidos", async () => {
    const local = await makeIdentity("nb_local");
    const remote = await makeIdentity("nb_remote");
    const rogue = await makeIdentity("nb_rogue");
    const expected = {
      sessionId: SESSION_ID,
      localNodeId: local.nodeId,
      peerNodeId: remote.nodeId,
      peerJwk: remote.publicJwk,
      peerThumbprint: remote.thumbprint,
    };
    const valid = await createHelloMessage({
      sessionId: SESSION_ID,
      fromNodeId: remote.nodeId,
      toNodeId: local.nodeId,
      keyThumbprint: remote.thumbprint,
      privateKey: remote.privateKey,
      nonce: "nonce_1234567890abcdef",
      issuedAt: NOW,
    });
    const verified = await verifyHelloObject(parseWireObject(valid), expected, NOW);
    expect(verified.nonce).toBe("nonce_1234567890abcdef");

    const wrongSigner = await createHelloMessage({
      sessionId: SESSION_ID,
      fromNodeId: remote.nodeId,
      toNodeId: local.nodeId,
      keyThumbprint: remote.thumbprint,
      privateKey: rogue.privateKey,
      nonce: "nonce_1234567890abcdef",
      issuedAt: NOW,
    });
    await expect(
      verifyHelloObject(parseWireObject(wrongSigner), expected, NOW),
    ).rejects.toMatchObject({ code: "PEER_NOT_AUTHORIZED" });

    const wrongThumbprint = await createHelloMessage({
      sessionId: SESSION_ID,
      fromNodeId: remote.nodeId,
      toNodeId: local.nodeId,
      keyThumbprint: rogue.thumbprint,
      privateKey: remote.privateKey,
      nonce: "nonce_1234567890abcdef",
      issuedAt: NOW,
    });
    await expect(
      verifyHelloObject(parseWireObject(wrongThumbprint), expected, NOW),
    ).rejects.toMatchObject({ code: "PEER_NOT_AUTHORIZED" });

    const expired = await createHelloMessage({
      sessionId: SESSION_ID,
      fromNodeId: remote.nodeId,
      toNodeId: local.nodeId,
      keyThumbprint: remote.thumbprint,
      privateKey: remote.privateKey,
      nonce: "nonce_1234567890abcdef",
      issuedAt: NOW - 120_001,
    });
    await expect(verifyHelloObject(parseWireObject(expired), expected, NOW)).rejects.toMatchObject({
      code: "PEER_HANDSHAKE_INVALID",
    });

    const wrongSession = await createHelloMessage({
      sessionId: "sess_outra_sessao_123456",
      fromNodeId: remote.nodeId,
      toNodeId: local.nodeId,
      keyThumbprint: remote.thumbprint,
      privateKey: remote.privateKey,
      nonce: "nonce_1234567890abcdef",
      issuedAt: NOW,
    });
    await expect(
      verifyHelloObject(parseWireObject(wrongSession), expected, NOW),
    ).rejects.toMatchObject({ code: "PEER_HANDSHAKE_INVALID" });

    await expect(
      verifyHelloObject({ ...parseWireObject(valid), nonce: "curto" }, expected, NOW),
    ).rejects.toMatchObject({ code: "PEER_HANDSHAKE_INVALID" });
  });

  it("recusa HELLO assinado por chave não autorizada sem entregar quadros", async () => {
    const responder = await setupResponder();
    await waitFor(() => responder.connection.sent.length > 0);
    expect(responder.signals.map((signal) => signal.kind)).toEqual(["ANSWER"]);

    const forged = await createHelloMessage({
      sessionId: SESSION_ID,
      fromNodeId: responder.remote.nodeId,
      toNodeId: responder.local.nodeId,
      keyThumbprint: responder.remote.thumbprint,
      privateKey: responder.rogue.privateKey,
      nonce: "nonce_1234567890abcdef",
      issuedAt: NOW,
    });
    responder.connection.deliver(forged);

    await waitFor(() => responder.link.getState() === "failed");
    expect(responder.link.getSnapshot().lastErrorCode).toBe("PEER_NOT_AUTHORIZED");
    expect(responder.frames).toEqual([]);
    expect(responder.connection.closed).toBe(true);
  });

  it("recusa quadro de aplicação antes do handshake e não envia dados antes de conectar", async () => {
    const responder = await setupResponder();
    expect(responder.link.sendFrame("control", "cedo")).toBe(false);
    responder.connection.deliver(
      JSON.stringify({ v: 1, type: "FRAME", channel: "control", payload: "cedo" }),
    );
    await waitFor(() => responder.link.getState() === "failed");
    expect(responder.link.getSnapshot().lastErrorCode).toBe("PEER_HANDSHAKE_REQUIRED");
    expect(responder.frames).toEqual([]);
  });

  it("completa handshake mútuo, multiplexa canais e recusa replay de HELLO", async () => {
    const responder = await setupResponder();
    await waitFor(() => responder.connection.sent.length > 0);
    expect(JSON.parse(responder.connection.sent[0]).type).toBe("HELLO");

    const hello = await createHelloMessage({
      sessionId: SESSION_ID,
      fromNodeId: responder.remote.nodeId,
      toNodeId: responder.local.nodeId,
      keyThumbprint: responder.remote.thumbprint,
      privateKey: responder.remote.privateKey,
      nonce: "nonce_1234567890abcdef",
      issuedAt: NOW,
    });
    responder.connection.deliver(hello);
    await waitFor(() => responder.link.getState() === "connected");
    expect(responder.link.getSnapshot().path).toBe("direct");

    responder.connection.deliver(
      JSON.stringify({ v: 1, type: "FRAME", channel: "execution", payload: "peça-1" }),
    );
    await waitFor(() => responder.frames.length === 1);
    expect(responder.frames[0]).toEqual({
      from: responder.remote.nodeId,
      channel: "execution",
      payload: "peça-1",
    });

    expect(responder.link.sendFrame("storage", "fragmento-1")).toBe(true);
    const sentFrame = responder.connection.sent[responder.connection.sent.length - 1];
    expect(JSON.parse(sentFrame)).toEqual({
      v: 1,
      type: "FRAME",
      channel: "storage",
      payload: "fragmento-1",
    });
    expect(responder.link.getSnapshot().sentMessages).toBe(1);
    expect(responder.link.getSnapshot().receivedMessages).toBe(1);

    responder.connection.deliver(hello);
    await waitFor(() => responder.link.getState() === "failed");
    expect(responder.link.getSnapshot().lastErrorCode).toBe("PEER_HANDSHAKE_REPLAY");
  });

  it("recusa canal fora da allowlist e quadro acima do limite", async () => {
    const responder = await setupResponder();
    await waitFor(() => responder.connection.sent.length > 0);
    const hello = await createHelloMessage({
      sessionId: SESSION_ID,
      fromNodeId: responder.remote.nodeId,
      toNodeId: responder.local.nodeId,
      keyThumbprint: responder.remote.thumbprint,
      privateKey: responder.remote.privateKey,
      nonce: "nonce_1234567890abcdef",
      issuedAt: NOW,
    });
    responder.connection.deliver(hello);
    await waitFor(() => responder.link.getState() === "connected");

    responder.connection.deliver(
      JSON.stringify({ v: 1, type: "FRAME", channel: "admin", payload: "x" }),
    );
    await waitFor(() => responder.link.getState() === "failed");
    expect(responder.link.getSnapshot().lastErrorCode).toBe("PEER_CHANNEL_INVALID");
  });

  it("iniciador sem resposta esgota o timeout e falha com código estável", async () => {
    const local = await makeIdentity("nb_local");
    const remote = await makeIdentity("nb_remote");
    const connection = new ScriptedConnection();
    const link = new PeerLink({
      peerNodeId: remote.nodeId,
      displayName: "Remoto",
      sessionId: SESSION_ID,
      role: "initiator",
      remoteJwk: remote.publicJwk,
      remoteThumbprint: remote.thumbprint,
      local,
      now: () => NOW,
      sendSignal: async () => undefined,
      createConnection: () => connection,
      onSessionChange: () => undefined,
      onChange: () => undefined,
      onFrame: () => undefined,
      reconnectBaseDelayMs: 5,
      maxReconnectAttempts: 0,
      connectTimeoutMs: 15,
    });
    await expect(link.start()).rejects.toMatchObject({ code: "PEER_RECONNECT_EXHAUSTED" });
    expect(link.getState()).toBe("failed");
  });
});
