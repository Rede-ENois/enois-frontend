import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { BrowserSignalKind } from "@/types/application/cooperative-network/browser-signal-kind";
import type { PeerChannel } from "@/types/application/cooperative-network/peer-channel";
import type { PeerIdentity } from "@/types/application/cooperative-network/peer-identity";
import type { PeerPath } from "@/types/application/cooperative-network/peer-path";
import type { PeerRole } from "@/types/application/cooperative-network/peer-role";
import type { PeerSessionSnapshot } from "@/types/application/cooperative-network/peer-session-snapshot";
import type { PeerSessionState } from "@/types/application/cooperative-network/peer-session-state";
import type { PeerTransportConnection } from "@/types/application/cooperative-network/peer-transport-connection";

import { CooperativeNetworkError } from "../runtime/cooperative-error";
import { toCooperativeError } from "./errors";
import {
  createHelloMessage,
  decodeFrameObject,
  encodeFrame,
  parseWireObject,
  randomNonce,
  randomSessionId,
  verifyHelloObject,
} from "./wire";

const MAX_BUFFERED_ICE = 64;

/**
 * Uma sessão P2P com um par: negociação via sinais, handshake mútuo assinado, multiplexação de
 * canais sobre o Data Channel e reconexão com backoff (lado iniciador).
 *
 * <p>A chave pública do par vem do diretório do Control Plane (conferida por thumbprint), nunca
 * do próprio canal; o HELLO assinado amarra sessão, os dois dispositivos, nonce e validade. Nada
 * recebido é executado: só quadros JSON validados contra a allowlist de canais.</p>
 */
export class PeerLink {
  private readonly options: {
    peerNodeId: string;
    displayName: string | null;
    role: PeerRole;
    remoteJwk: BrowserPublicJwk;
    remoteThumbprint: string;
    local: PeerIdentity;
    now: () => number;
    schedule: (fn: () => void, ms: number) => () => void;
    sendSignal: (input: {
      sessionId: string;
      kind: BrowserSignalKind;
      payload: string;
    }) => Promise<void>;
    createConnection: (sessionId: string, role: PeerRole) => PeerTransportConnection;
    onSessionChange: (oldSessionId: string, newSessionId: string | null) => void;
    onChange: () => void;
    onFrame: (fromNodeId: string, channel: PeerChannel, payload: string) => void;
    reconnectBaseDelayMs: number;
    maxReconnectAttempts: number;
    connectTimeoutMs: number;
  };
  private sessionId: string;
  private connection: PeerTransportConnection | null = null;
  private state: PeerSessionState = "signaling";
  private path: PeerPath = "unknown";
  private sentMessages = 0;
  private receivedMessages = 0;
  private reconnects = 0;
  private lastErrorCode: string | null = null;
  private helloSent = false;
  private helloVerified = false;
  private channelOpen = false;
  private signalingComplete = false;
  private remoteDescriptionSet = false;
  private outboundIce: string[] = [];
  private inboundIce: string[] = [];
  private readonly seenNonces = new Set<string>();
  private inbox: Promise<void> = Promise.resolve();
  private closedByUser = false;
  private terminal = false;
  private reconnectingCycle = false;
  private reconnectAttempts = 0;
  private connectCancel: (() => void) | null = null;
  private reconnectCancel: (() => void) | null = null;
  private connectResolve: (() => void) | null = null;
  private connectReject: ((error: CooperativeNetworkError) => void) | null = null;

  constructor(options: {
    peerNodeId: string;
    displayName: string | null;
    sessionId: string;
    role: PeerRole;
    remoteJwk: BrowserPublicJwk;
    remoteThumbprint: string;
    local: PeerIdentity;
    now: () => number;
    schedule?: (fn: () => void, ms: number) => () => void;
    sendSignal: (input: {
      sessionId: string;
      kind: BrowserSignalKind;
      payload: string;
    }) => Promise<void>;
    createConnection: (sessionId: string, role: PeerRole) => PeerTransportConnection;
    onSessionChange: (oldSessionId: string, newSessionId: string | null) => void;
    onChange: () => void;
    onFrame: (fromNodeId: string, channel: PeerChannel, payload: string) => void;
    reconnectBaseDelayMs: number;
    maxReconnectAttempts: number;
    connectTimeoutMs: number;
  }) {
    this.options = {
      ...options,
      schedule:
        options.schedule ??
        ((fn, ms) => {
          const timer = setTimeout(fn, ms);
          return () => clearTimeout(timer);
        }),
    };
    this.sessionId = options.sessionId;
  }

  getPeerNodeId(): string {
    return this.options.peerNodeId;
  }

  getSessionId(): string {
    return this.sessionId;
  }

  /** Chave pública P-256 autenticada do par (vinda do diretório e conferida por thumbprint). */
  getRemotePublicJwk(): BrowserPublicJwk {
    return this.options.remoteJwk;
  }

  getPath(): PeerPath {
    return this.path;
  }

  getState(): PeerSessionState {
    return this.state;
  }

  getSnapshot(): PeerSessionSnapshot {
    return {
      peerNodeId: this.options.peerNodeId,
      displayName: this.options.displayName,
      state: this.state,
      path: this.path,
      reconnects: this.reconnects,
      sentMessages: this.sentMessages,
      receivedMessages: this.receivedMessages,
      lastErrorCode: this.lastErrorCode,
    };
  }

  /** Inicia a sessão como iniciador; resolve no fim do handshake mútuo ou rejeita em falha. */
  start(): Promise<void> {
    if (this.options.role !== "initiator") {
      return Promise.reject(
        new CooperativeNetworkError("PEER_ROLE_INVALID", "Sessão respondente não inicia oferta."),
      );
    }
    const connected = new Promise<void>((resolve, reject) => {
      this.connectResolve = resolve;
      this.connectReject = reject;
    });
    void this.beginOffer().catch((error) => this.failWithError(error));
    return connected;
  }

  /** Processa um sinal vindo do Control Plane destinado a esta sessão. */
  async handleSignal(kind: BrowserSignalKind, payload: string): Promise<void> {
    if (this.terminal || this.closedByUser) return;
    if (kind === "OFFER") {
      if (this.options.role !== "responder") return;
      try {
        await this.acceptOffer(payload);
      } catch (error) {
        this.failWithError(error);
      }
      return;
    }
    if (kind === "ANSWER") {
      if (this.options.role !== "initiator" || this.remoteDescriptionSet) return;
      try {
        if (!this.connection) throw new Error("Conexão ausente.");
        await this.connection.acceptAnswer(payload);
        this.remoteDescriptionSet = true;
        await this.flushInboundIce();
      } catch {
        this.handleConnectionLost();
      }
      return;
    }
    if (kind === "ICE") {
      if (!this.remoteDescriptionSet) {
        if (this.inboundIce.length < MAX_BUFFERED_ICE) this.inboundIce.push(payload);
        return;
      }
      try {
        await this.connection?.addIceCandidate(payload);
      } catch {
        this.lastErrorCode = "WEBRTC_SIGNAL_INVALID";
        this.options.onChange();
      }
    }
  }

  sendFrame(channel: PeerChannel, payload: string): boolean {
    if (this.state !== "connected" || this.terminal || !this.connection) return false;
    const raw = encodeFrame(channel, payload);
    const sent = this.connection.send(raw);
    if (sent) this.sentMessages += 1;
    return sent;
  }

  /** Encerra a sessão por decisão local (não reconecta). */
  close(): void {
    if (this.terminal || this.closedByUser) return;
    this.closedByUser = true;
    this.clearTimers();
    this.connection?.close();
    this.state = "closed";
    this.rejectPending(
      new CooperativeNetworkError("PEER_CLOSED", "Sessão P2P encerrada localmente."),
    );
    this.options.onSessionChange(this.sessionId, null);
    this.options.onChange();
  }

  private async beginOffer(): Promise<void> {
    this.state = "signaling";
    this.startConnectTimer();
    const connection = this.openConnection(this.sessionId, "initiator");
    const offer = await connection.createOffer();
    await this.options.sendSignal({ sessionId: this.sessionId, kind: "OFFER", payload: offer });
    this.signalingComplete = true;
    await this.flushOutboundIce();
    this.options.onChange();
  }

  private async acceptOffer(payload: string): Promise<void> {
    this.state = "signaling";
    this.startConnectTimer();
    const connection = this.openConnection(this.sessionId, "responder");
    const answer = await connection.acceptOffer(payload);
    this.remoteDescriptionSet = true;
    await this.options.sendSignal({ sessionId: this.sessionId, kind: "ANSWER", payload: answer });
    this.signalingComplete = true;
    await this.flushOutboundIce();
    await this.flushInboundIce();
    this.options.onChange();
  }

  private openConnection(sessionId: string, role: PeerRole): PeerTransportConnection {
    const connection = this.options.createConnection(sessionId, role);
    this.connection = connection;
    this.helloSent = false;
    this.helloVerified = false;
    this.channelOpen = false;
    this.signalingComplete = false;
    this.remoteDescriptionSet = false;
    this.outboundIce = [];
    this.inboundIce = [];
    this.seenNonces.clear();
    connection.setHandlers({
      onIceCandidate: (candidate) => {
        void this.handleLocalIce(candidate);
      },
      onOpen: () => this.handleChannelOpen(),
      onMessage: (text) => this.enqueueInbound(text),
      onClose: () => this.handleConnectionLost(),
    });
    return connection;
  }

  private handleChannelOpen(): void {
    if (this.terminal || this.closedByUser) return;
    this.channelOpen = true;
    if (this.state === "signaling" || this.state === "connecting") {
      this.state = "handshaking";
      this.options.onChange();
    }
    void this.sendHello().catch((error) => this.failWithError(error));
  }

  private async sendHello(): Promise<void> {
    if (this.helloSent || this.terminal || this.closedByUser || !this.connection) return;
    this.helloSent = true;
    const hello = await createHelloMessage({
      sessionId: this.sessionId,
      fromNodeId: this.options.local.nodeId,
      toNodeId: this.options.peerNodeId,
      keyThumbprint: this.options.local.thumbprint,
      privateKey: this.options.local.privateKey,
      nonce: randomNonce(),
      issuedAt: this.options.now(),
    });
    if (this.terminal || this.closedByUser) return;
    if (!this.connection.send(hello)) {
      this.helloSent = false;
      this.handleConnectionLost();
    }
  }

  private enqueueInbound(text: string): void {
    this.inbox = this.inbox
      .then(() => this.processInbound(text))
      .catch((error) => {
        const failure = toCooperativeError(error, "PEER_FRAME_INVALID", "Mensagem P2P inválida.");
        this.fail(failure.code, failure.message);
      });
  }

  private async processInbound(text: string): Promise<void> {
    if (this.terminal || this.closedByUser) return;
    if (!this.channelOpen) {
      this.channelOpen = true;
      if (this.state === "signaling" || this.state === "connecting") {
        this.state = "handshaking";
      }
    }
    if (!this.helloSent) await this.sendHello();
    const record = parseWireObject(text);
    if (record.type === "HELLO") {
      if (this.helloVerified || this.state === "connected") {
        throw new CooperativeNetworkError(
          "PEER_HANDSHAKE_REPLAY",
          "Handshake P2P repetido na mesma sessão.",
        );
      }
      const verified = await verifyHelloObject(
        record,
        {
          sessionId: this.sessionId,
          localNodeId: this.options.local.nodeId,
          peerNodeId: this.options.peerNodeId,
          peerJwk: this.options.remoteJwk,
          peerThumbprint: this.options.remoteThumbprint,
        },
        this.options.now(),
      );
      if (this.seenNonces.has(verified.nonce)) {
        throw new CooperativeNetworkError(
          "PEER_HANDSHAKE_REPLAY",
          "Nonce de handshake P2P repetido.",
        );
      }
      this.seenNonces.add(verified.nonce);
      this.helloVerified = true;
      await this.completeHandshake();
      return;
    }
    if (record.type === "FRAME") {
      if (this.state !== "connected") {
        throw new CooperativeNetworkError(
          "PEER_HANDSHAKE_REQUIRED",
          "Quadro de aplicação recebido antes do handshake P2P.",
        );
      }
      const frame = decodeFrameObject(record);
      this.receivedMessages += 1;
      this.options.onFrame(this.options.peerNodeId, frame.channel, frame.payload);
      this.options.onChange();
      return;
    }
    throw new CooperativeNetworkError("PEER_FRAME_INVALID", "Tipo de mensagem P2P desconhecido.");
  }

  private async completeHandshake(): Promise<void> {
    if (this.state === "connected" || this.terminal || this.closedByUser) return;
    if (!this.helloSent || !this.helloVerified) return;
    this.clearConnectTimer();
    if (this.reconnectingCycle) {
      this.reconnects += 1;
      this.reconnectingCycle = false;
    }
    this.reconnectAttempts = 0;
    this.state = "connected";
    this.lastErrorCode = null;
    await this.refreshPath();
    if (this.terminal || this.closedByUser) return;
    const resolve = this.connectResolve;
    this.connectResolve = null;
    this.connectReject = null;
    resolve?.();
    this.options.onChange();
  }

  private async refreshPath(): Promise<void> {
    if (!this.connection) return;
    try {
      const path = await this.connection.getPath();
      if (!this.terminal && !this.closedByUser) this.path = path;
    } catch {
      this.path = "unknown";
    }
  }

  private async handleLocalIce(candidate: string): Promise<void> {
    if (this.terminal || this.closedByUser) return;
    if (!this.signalingComplete) {
      if (this.outboundIce.length < MAX_BUFFERED_ICE) this.outboundIce.push(candidate);
      return;
    }
    try {
      await this.options.sendSignal({ sessionId: this.sessionId, kind: "ICE", payload: candidate });
    } catch (error) {
      this.failWithError(error);
    }
  }

  private async flushOutboundIce(): Promise<void> {
    while (this.signalingComplete && this.outboundIce.length > 0) {
      const candidate = this.outboundIce.shift()!;
      await this.options.sendSignal({ sessionId: this.sessionId, kind: "ICE", payload: candidate });
    }
  }

  private async flushInboundIce(): Promise<void> {
    while (this.inboundIce.length > 0) {
      const candidate = this.inboundIce.shift()!;
      try {
        await this.connection?.addIceCandidate(candidate);
      } catch {
        this.lastErrorCode = "WEBRTC_SIGNAL_INVALID";
      }
    }
  }

  private startConnectTimer(): void {
    this.clearConnectTimer();
    this.connectCancel = this.options.schedule(() => {
      this.connectCancel = null;
      if (this.terminal || this.closedByUser || this.state === "connected") return;
      this.handleConnectionLost();
    }, this.options.connectTimeoutMs);
  }

  private clearConnectTimer(): void {
    this.connectCancel?.();
    this.connectCancel = null;
  }

  private clearTimers(): void {
    this.clearConnectTimer();
    this.reconnectCancel?.();
    this.reconnectCancel = null;
  }

  private handleConnectionLost(): void {
    if (this.terminal || this.closedByUser) return;
    this.clearConnectTimer();
    const stale = this.connection;
    this.connection = null;
    stale?.close();
    if (
      this.options.role === "initiator" &&
      this.reconnectAttempts < this.options.maxReconnectAttempts
    ) {
      this.scheduleReconnect();
      return;
    }
    const code =
      this.options.role === "initiator" ? "PEER_RECONNECT_EXHAUSTED" : "PEER_DISCONNECTED";
    if (this.options.role === "responder") {
      this.state = "disconnected";
      this.lastErrorCode = code;
      this.options.onSessionChange(this.sessionId, null);
      this.rejectPending(new CooperativeNetworkError(code, "Par P2P desconectado."));
      this.options.onChange();
      return;
    }
    this.fail(code, "Não foi possível restabelecer a conexão P2P.");
  }

  private scheduleReconnect(): void {
    this.reconnectAttempts += 1;
    this.reconnectingCycle = true;
    this.state = "reconnecting";
    this.path = "unknown";
    this.reconnectCancel?.();
    const attempt = this.reconnectAttempts;
    const delay = Math.min(this.options.reconnectBaseDelayMs * 2 ** (attempt - 1), 30_000);
    this.options.onChange();
    this.reconnectCancel = this.options.schedule(() => {
      this.reconnectCancel = null;
      if (this.terminal || this.closedByUser || this.state !== "reconnecting") return;
      void this.beginReconnect().catch((error) => this.failWithError(error));
    }, delay);
  }

  private async beginReconnect(): Promise<void> {
    const previousSession = this.sessionId;
    const nextSession = randomSessionId();
    this.sessionId = nextSession;
    this.options.onSessionChange(previousSession, nextSession);
    this.state = "signaling";
    this.signalingComplete = false;
    this.remoteDescriptionSet = false;
    this.startConnectTimer();
    const connection = this.openConnection(this.sessionId, "initiator");
    const offer = await connection.createOffer();
    await this.options.sendSignal({ sessionId: this.sessionId, kind: "OFFER", payload: offer });
    this.signalingComplete = true;
    await this.flushOutboundIce();
    this.options.onChange();
  }

  private failWithError(error: unknown): void {
    const failure = toCooperativeError(error, "PEER_FAILED", "Falha na sessão P2P.");
    this.fail(failure.code, failure.message);
  }

  private fail(code: string, message: string): void {
    if (this.terminal || this.closedByUser) return;
    this.terminal = true;
    this.clearTimers();
    const connection = this.connection;
    this.connection = null;
    connection?.close();
    this.state = "failed";
    this.lastErrorCode = code;
    this.path = "unknown";
    this.options.onSessionChange(this.sessionId, null);
    this.rejectPending(new CooperativeNetworkError(code, message));
    this.options.onChange();
  }

  private rejectPending(error: CooperativeNetworkError): void {
    const reject = this.connectReject;
    this.connectResolve = null;
    this.connectReject = null;
    reject?.(error);
  }
}
