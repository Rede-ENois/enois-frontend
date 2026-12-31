import type { BrowserNetworkSnapshot } from "@/types/application/cooperative-network/browser-network-snapshot";
import type { BrowserNodeApi } from "@/types/application/cooperative-network/browser-node-api";
import type { BrowserPeer } from "@/types/application/cooperative-network/browser-peer";
import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { BrowserSignal } from "@/types/application/cooperative-network/browser-signal";
import type { BrowserSignalKind } from "@/types/application/cooperative-network/browser-signal-kind";
import type { PeerChannel } from "@/types/application/cooperative-network/peer-channel";
import type { PeerIdentity } from "@/types/application/cooperative-network/peer-identity";
import type { PeerRole } from "@/types/application/cooperative-network/peer-role";
import type { PeerTransportFactory } from "@/types/application/cooperative-network/peer-transport-factory";

import { thumbprintOf } from "../identity/device-key";
import { CooperativeNetworkError } from "../runtime/cooperative-error";
import { toCooperativeError } from "./errors";
import { PeerLink } from "./peer-link";
import { randomSessionId } from "./wire";

const MAX_SIGNAL_PAYLOAD_CHARS = 32 * 1024;
const REPLACEABLE_STATES = new Set(["disconnected", "failed", "closed", "reconnecting"]);

/**
 * Camada P2P do Browser Node (etapa F): descoberta de pares pelo diretório, caixa de sinalização
 * do Control Plane, sessões multiplexadas, handshake mútuo e métricas direto × relay.
 *
 * <p>O ciclo é oportunístico: só roda enquanto `resume()` está ativo (runtime ativo, opt-in e aba
 * visível). `pause()` fecha sessões e para o polling — nada de conexão em segundo plano.</p>
 */
export class PeerNetwork {
  private readonly options: {
    api: BrowserNodeApi;
    getLocal: () => { identity: PeerIdentity; token: string } | null;
    factory: PeerTransportFactory;
    now: () => number;
    pollIntervalMs: number;
    reconnectBaseDelayMs: number;
    maxReconnectAttempts: number;
    connectTimeoutMs: number;
    schedule?: (fn: () => void, ms: number) => () => void;
    autoConnectPeers: boolean;
    autoConnectIntervalMs: number;
    autoConnectLimit: number;
    autoConnectFallbackMs: number;
  };
  private readonly supported: boolean;
  private active = false;
  private discovering = false;
  private lastErrorCode: string | null = null;
  private discovered: BrowserPeer[] = [];
  private readonly links = new Map<string, PeerLink>();
  private readonly sessionLinks = new Map<string, PeerLink>();
  private readonly pendingConnects = new Map<string, Promise<void>>();
  private readonly listeners = new Set<(snapshot: BrowserNetworkSnapshot) => void>();
  private readonly frameListeners = new Set<
    (fromNodeId: string, channel: PeerChannel, payload: string) => void
  >();
  private directMessages = 0;
  private relayMessages = 0;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private polling = false;
  private autoConnectLoopActive = false;
  private autoConnectCycleRunning = false;
  private autoConnectTimer: ReturnType<typeof setTimeout> | null = null;
  private autoConnectFallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly autoConnectFallbackWaiting = new Set<string>();
  private readonly autoConnectFallbackReady = new Set<string>();
  private snapshot: BrowserNetworkSnapshot;

  constructor(options: {
    api: BrowserNodeApi;
    getLocal: () => { identity: PeerIdentity; token: string } | null;
    factory: PeerTransportFactory;
    now?: () => number;
    pollIntervalMs?: number;
    reconnectBaseDelayMs?: number;
    maxReconnectAttempts?: number;
    connectTimeoutMs?: number;
    schedule?: (fn: () => void, ms: number) => () => void;
    autoConnectPeers?: boolean;
    autoConnectIntervalMs?: number;
    autoConnectLimit?: number;
    autoConnectFallbackMs?: number;
  }) {
    this.options = {
      ...options,
      now: options.now ?? (() => Date.now()),
      pollIntervalMs: options.pollIntervalMs ?? 1_500,
      reconnectBaseDelayMs: options.reconnectBaseDelayMs ?? 500,
      maxReconnectAttempts: options.maxReconnectAttempts ?? 4,
      connectTimeoutMs: options.connectTimeoutMs ?? 15_000,
      autoConnectPeers: options.autoConnectPeers === true,
      autoConnectIntervalMs: Math.max(10, options.autoConnectIntervalMs ?? 30_000),
      autoConnectLimit: Math.max(0, Math.min(16, Math.floor(options.autoConnectLimit ?? 3))),
      autoConnectFallbackMs: Math.max(10, options.autoConnectFallbackMs ?? 5_000),
    };
    this.supported = options.factory.supported;
    this.snapshot = this.buildSnapshot();
  }

  getSnapshot(): BrowserNetworkSnapshot {
    return this.snapshot;
  }

  subscribe(listener: (snapshot: BrowserNetworkSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Assina quadros de aplicação já autenticados e multiplexados de qualquer par conectado. */
  onFrame(
    listener: (fromNodeId: string, channel: PeerChannel, payload: string) => void,
  ): () => void {
    this.frameListeners.add(listener);
    return () => {
      this.frameListeners.delete(listener);
    };
  }

  /** Retoma o ciclo oportunístico (aba visível, participação ativa): polling de sinais liga. */
  resume(): void {
    if (!this.supported || this.active) return;
    this.active = true;
    this.lastErrorCode = null;
    this.emit();
    this.pollTimer = setInterval(() => {
      void this.pollOnce();
    }, this.options.pollIntervalMs);
    void this.pollOnce();
    this.startAutoConnect();
  }

  /** Suspende o ciclo: fecha todas as sessões e para o polling (sem apagar identidade). */
  pause(): void {
    this.stopAutoConnect();
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    const wasActive = this.active;
    this.active = false;
    this.discovering = false;
    this.discovered = [];
    const openLinks = [...this.links.values()];
    this.links.clear();
    this.sessionLinks.clear();
    for (const link of openLinks) link.close();
    this.lastErrorCode = null;
    if (wasActive || openLinks.length > 0 || this.snapshot.active) this.emit();
  }

  private startAutoConnect(): void {
    if (
      !this.options.autoConnectPeers ||
      this.options.autoConnectLimit < 1 ||
      !this.supported ||
      !this.active ||
      this.autoConnectLoopActive
    ) {
      return;
    }
    this.autoConnectLoopActive = true;
    void this.runAutoConnectCycle();
  }

  private stopAutoConnect(): void {
    this.autoConnectLoopActive = false;
    if (this.autoConnectTimer !== null) {
      clearTimeout(this.autoConnectTimer);
      this.autoConnectTimer = null;
    }
    if (this.autoConnectFallbackTimer !== null) {
      clearTimeout(this.autoConnectFallbackTimer);
      this.autoConnectFallbackTimer = null;
    }
    this.autoConnectFallbackWaiting.clear();
    this.autoConnectFallbackReady.clear();
  }

  private scheduleAutoConnect(delayMs = this.options.autoConnectIntervalMs): void {
    if (!this.autoConnectLoopActive || !this.active || !this.supported) return;
    if (this.autoConnectTimer !== null) {
      if (delayMs >= this.options.autoConnectIntervalMs) return;
      clearTimeout(this.autoConnectTimer);
      this.autoConnectTimer = null;
    }
    this.autoConnectTimer = setTimeout(() => {
      this.autoConnectTimer = null;
      void this.runAutoConnectCycle();
    }, delayMs);
  }

  /**
   * Espera de fallback para o par de menor `nodeId`: o menor inicia na hora; o maior só tenta
   * depois desta janela para não haver ofertas simultâneas, mas não fica preso se o menor for um
   * cliente antigo sem conexão automática.
   */
  private armAutoConnectFallback(): void {
    if (this.autoConnectFallbackTimer !== null) return;
    this.autoConnectFallbackTimer = setTimeout(() => {
      this.autoConnectFallbackTimer = null;
      for (const nodeId of this.autoConnectFallbackWaiting) {
        this.autoConnectFallbackReady.add(nodeId);
      }
      this.autoConnectFallbackWaiting.clear();
      this.scheduleAutoConnect(0);
    }, this.options.autoConnectFallbackMs);
  }

  /**
   * Ciclo oportunístico de conexão automática (etapa F/I): consulta o diretório, escolhe os
   * pares mais recentes ainda sem sessão e abre até `autoConnectLimit` sessões. O nó de menor
   * `nodeId` é o iniciador determinístico para não haver ofertas simultâneas (glare); o de maior
   * espera `autoConnectFallbackMs` antes de tentar o menor (fallback para cliente antigo sem a
   * conexão automática). Falha de um par não derruba o ciclo.
   */
  private async runAutoConnectCycle(): Promise<void> {
    if (!this.autoConnectLoopActive || !this.active || !this.supported) return;
    if (this.autoConnectCycleRunning) return;
    this.autoConnectCycleRunning = true;
    try {
      const local = this.options.getLocal();
      if (!local) return;
      let listed: BrowserPeer[];
      try {
        listed = await this.discoverPeers();
      } catch {
        return;
      }
      if (!this.autoConnectLoopActive || !this.active) return;
      const occupied = new Set<string>();
      for (const link of this.links.values()) {
        const state = link.getState();
        if (
          state === "connected" ||
          state === "signaling" ||
          state === "connecting" ||
          state === "handshaking" ||
          state === "reconnecting"
        ) {
          occupied.add(link.getPeerNodeId());
        }
      }
      const slots = Math.max(0, this.options.autoConnectLimit - occupied.size);
      if (slots <= 0) return;
      const unoccupied = listed
        .filter((peer) => peer.capabilities?.webRtc === true && !occupied.has(peer.nodeId))
        .sort((left, right) => {
          const leftSeen = left.lastSeenAt ? Date.parse(left.lastSeenAt) : 0;
          const rightSeen = right.lastSeenAt ? Date.parse(right.lastSeenAt) : 0;
          const leftMs = Number.isFinite(leftSeen) ? leftSeen : 0;
          const rightMs = Number.isFinite(rightSeen) ? rightSeen : 0;
          return rightMs - leftMs || left.nodeId.localeCompare(right.nodeId);
        });
      const candidates: BrowserPeer[] = [];
      for (const peer of unoccupied) {
        if (local.identity.nodeId < peer.nodeId || this.autoConnectFallbackReady.has(peer.nodeId)) {
          candidates.push(peer);
          continue;
        }
        if (!this.autoConnectFallbackWaiting.has(peer.nodeId)) {
          this.autoConnectFallbackWaiting.add(peer.nodeId);
        }
      }
      if (this.autoConnectFallbackWaiting.size > 0) this.armAutoConnectFallback();
      const selected = candidates.slice(0, slots);
      for (const peer of selected) {
        if (!this.autoConnectLoopActive || !this.active) break;
        try {
          await this.connect(peer.nodeId);
        } catch {
          // O próximo ciclo tenta de novo; outros pares seguem disponíveis.
        }
      }
    } finally {
      this.autoConnectCycleRunning = false;
      this.scheduleAutoConnect();
    }
  }

  async discoverPeers(): Promise<BrowserPeer[]> {
    this.requireSupported();
    if (!this.active) {
      throw new CooperativeNetworkError(
        "NETWORK_INACTIVE",
        "A rede P2P só descobre pares com a participação ativa e a aba visível.",
      );
    }
    const local = this.requireLocal();
    this.discovering = true;
    this.emit();
    try {
      const listed = await this.options.api.listPeers(local.token);
      const verified: BrowserPeer[] = [];
      for (const peer of listed) {
        if (peer.nodeId === local.identity.nodeId) continue;
        verified.push(await this.verifyPeer(peer, peer.nodeId));
      }
      this.discovered = verified;
      this.lastErrorCode = null;
      return verified;
    } catch (error) {
      const failure = toCooperativeError(
        error,
        "PEER_DISCOVERY_FAILED",
        "Não foi possível descobrir pares agora.",
      );
      this.lastErrorCode = failure.code;
      throw failure;
    } finally {
      this.discovering = false;
      this.emit();
    }
  }

  /** Inicia uma sessão P2P autenticada com um par autorizado; resolve no fim do handshake. */
  async connect(peerNodeId: string): Promise<void> {
    this.requireSupported();
    if (!this.active) {
      throw new CooperativeNetworkError(
        "NETWORK_INACTIVE",
        "A rede P2P só conecta com a participação ativa e a aba visível.",
      );
    }
    const local = this.requireLocal();
    if (!peerNodeId || peerNodeId === local.identity.nodeId) {
      throw new CooperativeNetworkError(
        "PEER_SELF",
        "Não há conexão P2P com o próprio dispositivo.",
      );
    }
    const pending = this.pendingConnects.get(peerNodeId);
    if (pending) return pending;
    const existing = this.links.get(peerNodeId);
    if (existing?.getState() === "connected") return;
    if (existing) this.dropLink(existing);
    const attempt = this.connectNew(peerNodeId, local);
    this.pendingConnects.set(peerNodeId, attempt);
    try {
      await attempt;
    } finally {
      this.pendingConnects.delete(peerNodeId);
    }
  }

  disconnect(peerNodeId: string): void {
    const link = this.links.get(peerNodeId);
    if (!link) return;
    this.dropLink(link);
    this.emit();
  }

  /** IDs dos pares com sessão P2P autenticada e conectada neste momento. */
  getConnectedPeerIds(): string[] {
    return [...this.links.values()]
      .filter((link) => link.getState() === "connected")
      .map((link) => link.getPeerNodeId());
  }

  /** JWK público do par conectado, ou null se não houver sessão autenticada ativa. */
  getConnectedPeerPublicJwk(peerNodeId: string): BrowserPublicJwk | null {
    const link = this.links.get(peerNodeId);
    if (!link || link.getState() !== "connected") return null;
    return link.getRemotePublicJwk();
  }

  /** Chave pública do par autorizado (da sessão ativa ou do último diretório descoberto). */
  peerPublicJwk(peerNodeId: string): BrowserPublicJwk | null {
    const link = this.links.get(peerNodeId);
    if (link) return link.getRemotePublicJwk();
    const discovered = this.discovered.find((peer) => peer.nodeId === peerNodeId);
    return discovered?.publicKey ?? null;
  }

  /** Envia um quadro já multiplexado no canal lógico; devolve false se o par não está conectado. */
  send(peerNodeId: string, channel: PeerChannel, payload: string): boolean {
    const link = this.links.get(peerNodeId);
    if (!link || link.getState() !== "connected") return false;
    const sent = link.sendFrame(channel, payload);
    if (!sent) return false;
    const path = link.getPath();
    if (path === "relay") this.relayMessages += 1;
    else if (path === "direct") this.directMessages += 1;
    this.emit();
    return true;
  }

  private async connectNew(
    peerNodeId: string,
    local: { identity: PeerIdentity; token: string },
  ): Promise<void> {
    let peer: BrowserPeer;
    try {
      peer = await this.verifyPeer(
        await this.options.api.getPeer(local.token, peerNodeId),
        peerNodeId,
      );
    } catch (error) {
      const failure = toCooperativeError(
        error,
        "PEER_NOT_AUTHORIZED",
        "Par não autorizado ou indisponível no diretório.",
      );
      this.lastErrorCode = failure.code;
      this.emit();
      throw failure;
    }
    const sessionId = randomSessionId();
    const link = this.createLink({ peer, sessionId, role: "initiator", local: local.identity });
    this.links.set(peerNodeId, link);
    this.sessionLinks.set(sessionId, link);
    this.emit();
    try {
      await link.start();
    } catch (error) {
      const failure = toCooperativeError(error, "PEER_FAILED", "Falha ao conectar ao par P2P.");
      this.lastErrorCode = failure.code;
      this.emit();
      throw failure;
    }
  }

  private createLink(input: {
    peer: BrowserPeer;
    sessionId: string;
    role: PeerRole;
    local: PeerIdentity;
  }): PeerLink {
    const link: PeerLink = new PeerLink({
      peerNodeId: input.peer.nodeId,
      displayName: input.peer.displayName,
      sessionId: input.sessionId,
      role: input.role,
      remoteJwk: input.peer.publicKey,
      remoteThumbprint: input.peer.keyThumbprint,
      local: input.local,
      now: this.options.now,
      schedule: this.options.schedule,
      sendSignal: (signal) => this.sendSignal(input.peer.nodeId, signal),
      createConnection: (sessionId, role) =>
        this.options.factory.create({ remoteNodeId: input.peer.nodeId, sessionId, role }),
      onSessionChange: (oldSessionId, newSessionId) => {
        if (this.sessionLinks.get(oldSessionId) === link) {
          this.sessionLinks.delete(oldSessionId);
        }
        if (newSessionId) this.sessionLinks.set(newSessionId, link);
      },
      onChange: () => this.emit(),
      onFrame: (fromNodeId, channel, payload) => this.dispatchFrame(fromNodeId, channel, payload),
      reconnectBaseDelayMs: this.options.reconnectBaseDelayMs,
      maxReconnectAttempts: this.options.maxReconnectAttempts,
      connectTimeoutMs: this.options.connectTimeoutMs,
    });
    return link;
  }

  private dropLink(link: PeerLink): void {
    if (this.links.get(link.getPeerNodeId()) === link) {
      this.links.delete(link.getPeerNodeId());
    }
    for (const [sessionId, mapped] of this.sessionLinks) {
      if (mapped === link) this.sessionLinks.delete(sessionId);
    }
    link.close();
  }

  private async sendSignal(
    toNodeId: string,
    signal: { sessionId: string; kind: BrowserSignalKind; payload: string },
  ): Promise<void> {
    if (signal.payload.length > MAX_SIGNAL_PAYLOAD_CHARS) {
      throw new CooperativeNetworkError("PEER_SIGNAL_INVALID", "Sinal P2P grande demais.");
    }
    const local = this.options.getLocal();
    if (!local) {
      throw new CooperativeNetworkError(
        "NOT_REGISTERED",
        "Dispositivo sem credencial para sinalizar.",
      );
    }
    try {
      await this.options.api.sendSignal(local.token, {
        toNodeId,
        sessionId: signal.sessionId,
        kind: signal.kind,
        payload: signal.payload,
      });
    } catch (error) {
      throw toCooperativeError(error, "PEER_SIGNAL_FAILED", "Falha ao enviar sinal P2P.");
    }
  }

  private async pollOnce(): Promise<void> {
    if (!this.active || !this.supported || this.polling) return;
    const local = this.options.getLocal();
    if (!local) return;
    this.polling = true;
    const token = local.token;
    try {
      const signals = await this.options.api.pollSignals(token);
      for (const signal of signals) {
        if (!this.active || !this.supported) break;
        if (signal.toNodeId !== local.identity.nodeId) continue;
        try {
          await this.routeSignal(signal, local.identity, token);
        } catch (error) {
          this.lastErrorCode = toCooperativeError(
            error,
            "PEER_SIGNAL_FAILED",
            "Sinal P2P recusado.",
          ).code;
          this.emit();
        }
        try {
          await this.options.api.ackSignal(token, signal.id);
        } catch (error) {
          this.lastErrorCode = toCooperativeError(
            error,
            "PEER_SIGNAL_ACK_FAILED",
            "Falha ao confirmar sinal P2P.",
          ).code;
          this.emit();
        }
      }
    } catch (error) {
      this.lastErrorCode = toCooperativeError(
        error,
        "PEER_SIGNAL_POLL_FAILED",
        "Falha ao consultar sinais P2P.",
      ).code;
      this.emit();
    } finally {
      this.polling = false;
    }
  }

  private async routeSignal(
    signal: BrowserSignal,
    local: PeerIdentity,
    token: string,
  ): Promise<void> {
    if (signal.fromNodeId === local.nodeId) return;
    const existing = this.sessionLinks.get(signal.sessionId);
    if (existing) {
      if (existing.getPeerNodeId() !== signal.fromNodeId) return;
      await existing.handleSignal(signal.kind, signal.payload);
      return;
    }
    if (signal.kind !== "OFFER") return;
    const current = this.links.get(signal.fromNodeId);
    if (current && !REPLACEABLE_STATES.has(current.getState())) return;
    if (current) this.dropLink(current);
    const peer = await this.verifyPeer(
      await this.options.api.getPeer(token, signal.fromNodeId),
      signal.fromNodeId,
    );
    const link = this.createLink({
      peer,
      sessionId: signal.sessionId,
      role: "responder",
      local,
    });
    this.links.set(peer.nodeId, link);
    this.sessionLinks.set(signal.sessionId, link);
    this.emit();
    await link.handleSignal("OFFER", signal.payload);
  }

  private async verifyPeer(peer: BrowserPeer, expectedNodeId: string): Promise<BrowserPeer> {
    if (!peer || peer.nodeId !== expectedNodeId) {
      throw new CooperativeNetworkError(
        "PEER_NOT_AUTHORIZED",
        "Dispositivo do diretório fora do contrato.",
      );
    }
    const jwk = peer.publicKey;
    if (
      !jwk ||
      jwk.kty !== "EC" ||
      jwk.crv !== "P-256" ||
      typeof jwk.x !== "string" ||
      typeof jwk.y !== "string"
    ) {
      throw new CooperativeNetworkError(
        "PEER_NOT_AUTHORIZED",
        "Chave pública do par fora do contrato P-256.",
      );
    }
    let computed: string;
    try {
      computed = await thumbprintOf(jwk);
    } catch {
      throw new CooperativeNetworkError("PEER_NOT_AUTHORIZED", "Chave pública do par inválida.");
    }
    if (computed !== peer.keyThumbprint) {
      throw new CooperativeNetworkError(
        "PEER_NOT_AUTHORIZED",
        "Chave pública não corresponde ao thumbprint autorizado.",
      );
    }
    if (peer.capabilities?.webRtc !== true) {
      throw new CooperativeNetworkError(
        "PEER_NOT_AUTHORIZED",
        "Par não declarou WebRTC para a sessão P2P.",
      );
    }
    return peer;
  }

  private dispatchFrame(fromNodeId: string, channel: PeerChannel, payload: string): void {
    for (const listener of this.frameListeners) listener(fromNodeId, channel, payload);
  }

  private requireSupported(): void {
    if (!this.supported) {
      throw new CooperativeNetworkError(
        "WEBRTC_UNSUPPORTED",
        "Este navegador não oferece RTCPeerConnection para conexões P2P.",
      );
    }
  }

  private requireLocal(): { identity: PeerIdentity; token: string } {
    const local = this.options.getLocal();
    if (!local) {
      throw new CooperativeNetworkError(
        "NOT_REGISTERED",
        "Ative este dispositivo antes de usar a rede P2P.",
      );
    }
    return local;
  }

  private buildSnapshot(): BrowserNetworkSnapshot {
    let state: BrowserNetworkSnapshot["state"];
    if (!this.supported) state = "unsupported";
    else if (!this.active) state = "inactive";
    else if (this.discovering) state = "discovering";
    else if (
      [...this.links.values()].some((link) =>
        ["signaling", "connecting", "handshaking", "reconnecting"].includes(link.getState()),
      )
    ) {
      state = "connecting";
    } else if (this.lastErrorCode) state = "error";
    else state = "idle";
    return {
      supported: this.supported,
      active: this.active,
      state,
      discovered: this.discovered,
      peers: [...this.links.values()].map((link) => link.getSnapshot()),
      directMessages: this.directMessages,
      relayMessages: this.relayMessages,
      lastErrorCode: this.lastErrorCode,
    };
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of this.listeners) listener(this.snapshot);
  }
}
