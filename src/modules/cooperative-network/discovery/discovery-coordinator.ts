import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";
import type { BrowserDiscoveredPeer } from "@/types/application/cooperative-network/browser-discovered-peer";
import type { BrowserDiscoverySnapshot } from "@/types/application/cooperative-network/browser-discovery-snapshot";
import type { BrowserDiscoveryStore } from "@/types/application/cooperative-network/browser-discovery-store";
import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { DiscoveryLogEntryBody } from "@/types/application/cooperative-network/discovery-log-entry-body";
import type { DiscoveryMessageBody } from "@/types/application/cooperative-network/discovery-message-body";
import type { DiscoveryStoreState } from "@/types/application/cooperative-network/discovery-store-state";
import type { DiscoveryTrustedPeer } from "@/types/application/cooperative-network/discovery-trusted-peer";
import type { PeerIdentity } from "@/types/application/cooperative-network/peer-identity";
import type { SignedDiscoveryEntry } from "@/types/application/cooperative-network/signed-discovery-entry";

import { thumbprintOf } from "../identity/device-key";
import { CooperativeNetworkError } from "../runtime/cooperative-error";
import {
  DISCOVERY_DEFAULT_ANNOUNCE_TTL_MS,
  DISCOVERY_MAX_ANNOUNCE_TTL_MS,
  DISCOVERY_MAX_VERSION,
  MAX_DISCOVERY_ENTRIES_PER_MESSAGE,
  createSignedDiscoveryEntry,
  createSignedDiscoveryMessage,
  normalizeDiscoveryPublicJwk,
  parseDiscoveryEnvelope,
  validateDiscoveryEntryBody,
  verifyDiscoveryEnvelope,
  verifySignedDiscoveryEntry,
} from "./discovery-protocol";
import { MemoryBrowserDiscoveryStore } from "./memory-discovery-store";

const DEFAULT_SYNC_INTERVAL_MS = 15_000;
const DEFAULT_REQUEST_TIMEOUT_MS = 5_000;
const MAX_SEEN_REQUESTS = 2_048;
const ERROR_CODE_PATTERN = /^[A-Z][A-Z0-9_]{1,63}$/;

function errorCodeOf(error: unknown, fallback: string): string {
  if (error instanceof CooperativeNetworkError && ERROR_CODE_PATTERN.test(error.code)) {
    return error.code;
  }
  return fallback;
}

function newDiscoveryRequestId(): string {
  const cryptoObject = globalThis.crypto;
  if (!cryptoObject || typeof cryptoObject.randomUUID !== "function") {
    throw new CooperativeNetworkError(
      "CRYPTO_UNAVAILABLE",
      "WebCrypto indisponível para gerar o identificador da mensagem de descoberta.",
    );
  }
  return `dc_${cryptoObject.randomUUID()}`;
}

function sameCapabilities(
  left: Partial<BrowserCapabilities> | null,
  right: Partial<BrowserCapabilities>,
): boolean {
  if (!left) return false;
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  for (const key of keys) {
    if (left[key as keyof BrowserCapabilities] !== right[key as keyof BrowserCapabilities]) {
      return false;
    }
  }
  return true;
}

function winsTie(incoming: SignedDiscoveryEntry, current: SignedDiscoveryEntry): boolean {
  // Equivocação (mesma versão, ids diferentes): revogação vence anúncio e, no mesmo tipo, vence o
  // menor id lexicográfico. A regra não depende da ordem de chegada.
  const incomingRevoke = incoming.body.kind === "REVOKE";
  const currentRevoke = current.body.kind === "REVOKE";
  if (incomingRevoke !== currentRevoke) return incomingRevoke;
  return incoming.id < current.id;
}

/**
 * Coordenador da descoberta distribuída (etapa I).
 *
 * <p>Mantém um log replicado por dispositivo: cada autor assina entradas versionadas com sua
 * chave P-256 e o id é o hash do corpo canônico. As entradas viajam no canal lógico `discovery`
 * dentro de envelopes assinados e amarrados à sessão P2P; a confiança na chave do autor vem do
 * diretório/sessão ou do cache de âncoras já verificadas — nunca de uma chave enviada no quadro.
 * Não há consenso global: cada nó reconcilia localmente por regras determinísticas (maior versão
 * vence; empate idêntico é duplicata; empate divergente é resolvido por `winsTie`; versão menor é
 * rollback bloqueado; revogação é terminal).</p>
 */
export class DiscoveryCoordinator {
  private readonly options: {
    now: () => number;
    schedule: (fn: () => void, ms: number) => () => void;
    syncIntervalMs: number;
    requestTimeoutMs: number;
    announceTtlMs: number;
    getLocal: () => {
      identity: PeerIdentity;
      displayName: string;
      runtimeVersion: string;
      capabilities: BrowserCapabilities;
    } | null;
    getConnectedPeerIds: () => string[];
    getPeerJwk: (peerNodeId: string) => BrowserPublicJwk | null;
    sendFrame: (peerNodeId: string, payload: string) => boolean;
    store: BrowserDiscoveryStore;
    onChange?: (snapshot: BrowserDiscoverySnapshot) => void;
  };
  private active = false;
  private disposed = false;
  private ownerUserId: string | null = null;
  private readonly trusted = new Map<string, DiscoveryTrustedPeer>();
  private readonly heads = new Map<string, SignedDiscoveryEntry>();
  private readonly seenRequests = new Map<string, number>();
  private readonly pending = new Map<
    string,
    {
      peerNodeId: string;
      promise: Promise<void>;
      resolve: () => void;
      reject: (error: CooperativeNetworkError) => void;
      cancel: () => void;
    }
  >();
  private timerCancel: (() => void) | null = null;
  private syncInFlight = false;
  private rerunAfterSync = false;
  private saveChain: Promise<void> = Promise.resolve();
  private lastConnectedKey = "";
  private reconciled = 0;
  private duplicates = 0;
  private conflicts = 0;
  private rollbacks = 0;
  private rejected = 0;
  private logsSent = 0;
  private logsReceived = 0;
  private lastErrorCode: string | null = null;
  private snapshot: BrowserDiscoverySnapshot;

  constructor(options: {
    now?: () => number;
    schedule?: (fn: () => void, ms: number) => () => void;
    syncIntervalMs?: number;
    requestTimeoutMs?: number;
    announceTtlMs?: number;
    getLocal: () => {
      identity: PeerIdentity;
      displayName: string;
      runtimeVersion: string;
      capabilities: BrowserCapabilities;
    } | null;
    getConnectedPeerIds: () => string[];
    getPeerJwk: (peerNodeId: string) => BrowserPublicJwk | null;
    sendFrame: (peerNodeId: string, payload: string) => boolean;
    store?: BrowserDiscoveryStore;
    onChange?: (snapshot: BrowserDiscoverySnapshot) => void;
  }) {
    this.options = {
      now: options.now ?? (() => Date.now()),
      schedule:
        options.schedule ??
        ((fn, ms) => {
          const timer = setTimeout(fn, ms);
          return () => clearTimeout(timer);
        }),
      syncIntervalMs: Math.max(1, options.syncIntervalMs ?? DEFAULT_SYNC_INTERVAL_MS),
      requestTimeoutMs: Math.max(1, options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS),
      announceTtlMs: Math.min(
        DISCOVERY_MAX_ANNOUNCE_TTL_MS,
        Math.max(1_000, options.announceTtlMs ?? DISCOVERY_DEFAULT_ANNOUNCE_TTL_MS),
      ),
      getLocal: options.getLocal,
      getConnectedPeerIds: options.getConnectedPeerIds,
      getPeerJwk: options.getPeerJwk,
      sendFrame: options.sendFrame,
      store: options.store ?? new MemoryBrowserDiscoveryStore(),
      onChange: options.onChange,
    };
    this.snapshot = this.buildSnapshot();
  }

  getSnapshot(): BrowserDiscoverySnapshot {
    this.snapshot = this.buildSnapshot();
    return this.snapshot;
  }

  isActive(): boolean {
    return this.active;
  }

  /** Carrega âncoras e log persistidos do dono; estado corrompido é descartado, não derruba o nó. */
  async load(ownerUserId: string): Promise<void> {
    if (this.disposed) return;
    if (this.ownerUserId !== ownerUserId) {
      this.resetMemory();
      this.ownerUserId = ownerUserId;
    }
    let state: DiscoveryStoreState | null;
    try {
      state = await this.options.store.load(ownerUserId);
    } catch {
      this.lastErrorCode = "DISCOVERY_STORE_UNAVAILABLE";
      this.emit();
      return;
    }
    if (this.ownerUserId !== ownerUserId || !state || state.version !== 1) {
      this.emit();
      return;
    }
    if (Array.isArray(state.trusted)) {
      for (const raw of state.trusted) {
        try {
          await this.trustPeer(raw.nodeId, raw.publicKey, raw.keyThumbprint, false);
        } catch (error) {
          this.rejected += 1;
          this.lastErrorCode = errorCodeOf(error, "DISCOVERY_KEY_MISMATCH");
        }
      }
    }
    if (Array.isArray(state.entries)) {
      for (const raw of state.entries) {
        try {
          await this.acceptTrustedEntry(raw, false);
        } catch (error) {
          this.rejected += 1;
          this.lastErrorCode = errorCodeOf(error, "DISCOVERY_ENTRY_INVALID");
        }
      }
    }
    this.emit();
  }

  async clear(ownerUserId: string): Promise<void> {
    try {
      await this.options.store.clear(ownerUserId);
    } catch {
      this.lastErrorCode = "DISCOVERY_STORE_UNAVAILABLE";
    }
    if (this.ownerUserId === ownerUserId) this.ownerUserId = null;
    this.resetMemory();
    this.emit();
  }

  /** Garante que o log local e as âncoras pendentes foram gravados. */
  async flush(): Promise<void> {
    await this.saveChain;
  }

  /** Pausa: para o ciclo oportunístico, ignora quadros e rejeita sincronizações pendentes. */
  pause(): void {
    const wasActive = this.active;
    this.active = false;
    this.cancelTimer();
    this.rejectAllPending("DISCOVERY_INACTIVE", "Descoberta distribuída pausada neste navegador.");
    if (wasActive) this.emit();
  }

  resume(): void {
    if (this.disposed || this.active) return;
    this.active = true;
    this.emit();
    this.scheduleTick(0);
  }

  dispose(): void {
    this.disposed = true;
    this.pause();
    this.cancelTimer();
  }

  /** Registra a chave de um par que veio do diretório ou de uma sessão P2P autenticada. */
  async rememberTrustedPeer(input: {
    nodeId: string;
    publicKey: BrowserPublicJwk;
    keyThumbprint?: string;
  }): Promise<boolean> {
    try {
      await this.trustPeer(input.nodeId, input.publicKey, input.keyThumbprint, true);
      this.emit();
      return true;
    } catch (error) {
      this.recordRejected(errorCodeOf(error, "DISCOVERY_KEY_MISMATCH"));
      return false;
    }
  }

  async rememberTrustedPeers(
    peers: Array<{ nodeId: string; publicKey: BrowserPublicJwk; keyThumbprint?: string }>,
  ): Promise<void> {
    let changed = false;
    for (const peer of peers) {
      if (await this.rememberTrustedPeer(peer)) changed = true;
    }
    if (changed) this.emit();
  }

  /** Avisa quando as sessões P2P conectadas mudam: destrava pendências e dispara sincronização. */
  handlePeersChanged(connectedPeerIds: string[]): void {
    if (!this.active || this.disposed) return;
    const key = [...connectedPeerIds].sort().join(",");
    if (key === this.lastConnectedKey) return;
    this.lastConnectedKey = key;
    const connected = new Set(connectedPeerIds);
    for (const [requestId, pending] of [...this.pending.entries()]) {
      if (connected.has(pending.peerNodeId)) continue;
      pending.cancel();
      this.pending.delete(requestId);
      pending.reject(
        new CooperativeNetworkError("DISCOVERY_PEER_UNAVAILABLE", "Par P2P desconectado."),
      );
    }
    this.nudge();
  }

  /** Executa uma rodada imediata (anúncio próprio + pedido de log aos pares conectados). */
  nudge(): void {
    if (!this.active || this.disposed) return;
    if (this.syncInFlight) {
      this.rerunAfterSync = true;
      return;
    }
    void this.runSync();
  }

  async runSync(): Promise<void> {
    if (!this.active || this.disposed) return;
    if (this.syncInFlight) {
      this.rerunAfterSync = true;
      return;
    }
    this.syncInFlight = true;
    try {
      const local = this.options.getLocal();
      if (!local) return;
      await this.trustOwnKey(local);
      const own = await this.ensureOwnAnnouncement(local);
      const peers = this.options
        .getConnectedPeerIds()
        .filter(
          (peerId) => peerId !== local.identity.nodeId && Boolean(this.options.getPeerJwk(peerId)),
        );
      for (const peerId of peers) {
        await this.sendAnnouncement(peerId, local, own);
        void this.syncWithPeer(peerId).catch((error) => {
          this.recordError(errorCodeOf(error, "DISCOVERY_PEER_UNAVAILABLE"));
        });
      }
    } catch (error) {
      this.recordError(errorCodeOf(error, "DISCOVERY_SYNC_FAILED"));
    } finally {
      this.syncInFlight = false;
      if (this.rerunAfterSync) {
        this.rerunAfterSync = false;
        this.nudge();
      }
    }
  }

  /** Cria e anuncia uma nova versão (explícita) do log deste dispositivo. */
  async announce(): Promise<SignedDiscoveryEntry> {
    if (!this.active || this.disposed) {
      throw new CooperativeNetworkError(
        "DISCOVERY_INACTIVE",
        "Descoberta distribuída só anuncia com participação ativa e aba visível.",
      );
    }
    const local = this.options.getLocal();
    if (!local) {
      throw new CooperativeNetworkError("DISCOVERY_INACTIVE", "Dispositivo sem identidade ativa.");
    }
    await this.trustOwnKey(local);
    const own = await this.buildAnnouncement(local);
    const peers = this.options
      .getConnectedPeerIds()
      .filter(
        (peerId) => peerId !== local.identity.nodeId && Boolean(this.options.getPeerJwk(peerId)),
      );
    for (const peerId of peers) await this.sendAnnouncement(peerId, local, own);
    this.emit();
    return own;
  }

  /** Pede o log atual de um par conectado e resolve quando a resposta assinada chega. */
  async syncWithPeer(peerNodeId: string): Promise<void> {
    if (!this.active || this.disposed) {
      throw new CooperativeNetworkError(
        "DISCOVERY_INACTIVE",
        "Descoberta distribuída não está ativa neste navegador.",
      );
    }
    const local = this.options.getLocal();
    if (!local) {
      throw new CooperativeNetworkError("DISCOVERY_INACTIVE", "Dispositivo sem identidade ativa.");
    }
    if (!this.options.getPeerJwk(peerNodeId) || peerNodeId === local.identity.nodeId) {
      throw new CooperativeNetworkError(
        "DISCOVERY_PEER_UNAVAILABLE",
        "Par P2P não está conectado para descoberta.",
      );
    }
    for (const pending of this.pending.values()) {
      if (pending.peerNodeId === peerNodeId) return pending.promise;
    }
    const requestId = newDiscoveryRequestId();
    const issuedAt = this.options.now();
    let resolvePending!: () => void;
    let rejectPending!: (error: CooperativeNetworkError) => void;
    const promise = new Promise<void>((resolve, reject) => {
      resolvePending = resolve;
      rejectPending = reject;
    });
    // O chamador recebe o erro pelo retorno de `syncWithPeer`; este handler evita que uma rejeição
    // síncrona (timeout/pausa) dispare primeiro como promessa não tratada.
    void promise.catch(() => undefined);
    const cancel = this.options.schedule(() => {
      const pending = this.pending.get(requestId);
      if (!pending) return;
      this.pending.delete(requestId);
      pending.reject(
        new CooperativeNetworkError("DISCOVERY_TIMEOUT", "Par não respondeu ao pedido de log."),
      );
      this.recordError("DISCOVERY_TIMEOUT");
    }, this.options.requestTimeoutMs);
    this.pending.set(requestId, {
      peerNodeId,
      promise,
      resolve: resolvePending,
      reject: rejectPending,
      cancel,
    });
    try {
      const raw = await createSignedDiscoveryMessage({
        privateKey: local.identity.privateKey,
        type: "LOG_REQUEST",
        requestId,
        fromNodeId: local.identity.nodeId,
        toNodeId: peerNodeId,
        issuedAt,
      });
      if (!this.active || this.disposed) {
        const pending = this.pending.get(requestId);
        if (pending) {
          pending.cancel();
          this.pending.delete(requestId);
        }
        rejectPending(
          new CooperativeNetworkError("DISCOVERY_INACTIVE", "Descoberta pausada na requisição."),
        );
        return promise;
      }
      if (!this.options.sendFrame(peerNodeId, raw)) {
        const pending = this.pending.get(requestId);
        if (pending) {
          pending.cancel();
          this.pending.delete(requestId);
        }
        rejectPending(
          new CooperativeNetworkError(
            "DISCOVERY_PEER_UNAVAILABLE",
            "Par P2P desconectado durante o pedido de log.",
          ),
        );
        return promise;
      }
      this.logsSent += 1;
      this.emit();
    } catch (error) {
      const pending = this.pending.get(requestId);
      if (pending) {
        pending.cancel();
        this.pending.delete(requestId);
      }
      rejectPending(
        error instanceof CooperativeNetworkError
          ? error
          : new CooperativeNetworkError("DISCOVERY_MESSAGE_INVALID", "Pedido de log inválido."),
      );
    }
    return promise;
  }

  /** Processa um quadro do canal `discovery`; erro nunca escapa para a sessão P2P. */
  async handleFrame(fromNodeId: string, raw: string): Promise<void> {
    if (this.disposed || !this.active) return;
    const local = this.options.getLocal();
    if (!local) return;
    const peerJwk = this.options.getPeerJwk(fromNodeId);
    if (!peerJwk) {
      this.recordRejected("DISCOVERY_PEER_UNAUTHORIZED");
      return;
    }
    try {
      await this.trustPeer(fromNodeId, peerJwk, undefined, true);
    } catch (error) {
      this.recordRejected(errorCodeOf(error, "DISCOVERY_KEY_MISMATCH"));
      return;
    }
    let body: DiscoveryMessageBody;
    try {
      const envelope = parseDiscoveryEnvelope(raw);
      body = await verifyDiscoveryEnvelope(envelope, {
        peerJwk,
        fromNodeId,
        toNodeId: local.identity.nodeId,
        nowMs: this.options.now(),
      });
    } catch (error) {
      this.recordRejected(errorCodeOf(error, "DISCOVERY_MESSAGE_INVALID"));
      return;
    }
    try {
      if (body.type === "LOG_REQUEST") {
        if (!this.markSeen(body.requestId, body.expiresAt)) {
          this.recordRejected("DISCOVERY_REPLAY");
          return;
        }
        this.logsReceived += 1;
        await this.respondWithLog(body, local);
        return;
      }
      if (body.type === "ANNOUNCE") {
        if (!this.markSeen(body.requestId, body.expiresAt)) {
          this.recordRejected("DISCOVERY_REPLAY");
          return;
        }
        this.logsReceived += 1;
        await this.acceptEntries(body.entries);
        this.emit();
        return;
      }
      this.logsReceived += 1;
      await this.acceptEntries(body.entries);
      const pending = this.pending.get(body.requestId);
      if (pending && pending.peerNodeId === fromNodeId) {
        pending.cancel();
        this.pending.delete(body.requestId);
        pending.resolve();
      }
      this.emit();
    } catch (error) {
      this.recordRejected(errorCodeOf(error, "DISCOVERY_MESSAGE_INVALID"));
    }
  }

  /** Anúncios válidos e não expirados conhecidos, excluindo o próprio dispositivo. */
  listPeers(): BrowserDiscoveredPeer[] {
    const localNodeId = this.options.getLocal()?.identity.nodeId ?? null;
    const now = this.options.now();
    const peers: BrowserDiscoveredPeer[] = [];
    for (const entry of this.heads.values()) {
      const body = entry.body;
      if (body.nodeId === localNodeId) continue;
      if (body.kind !== "ANNOUNCE" || !body.expiresAt || body.expiresAt <= now) continue;
      peers.push({
        nodeId: body.nodeId,
        displayName: body.displayName ?? body.nodeId,
        capabilities: body.capabilities ?? {},
        runtimeVersion: body.runtimeVersion ?? "",
        version: body.version,
        issuedAt: body.issuedAt,
        expiresAt: body.expiresAt,
      });
    }
    return peers.sort((left, right) => left.nodeId.localeCompare(right.nodeId));
  }

  getEntry(nodeId: string): SignedDiscoveryEntry | null {
    return this.heads.get(nodeId) ?? null;
  }

  private buildSnapshot(): BrowserDiscoverySnapshot {
    const localNodeId = this.options.getLocal()?.identity.nodeId ?? null;
    const now = this.options.now();
    let knownNodes = 0;
    for (const entry of this.heads.values()) {
      const body = entry.body;
      if (body.nodeId === localNodeId) continue;
      if (body.kind === "ANNOUNCE" && body.expiresAt !== null && body.expiresAt > now) {
        knownNodes += 1;
      }
    }
    return {
      active: this.active,
      knownNodes,
      trustedNodes: this.trusted.size,
      reconciled: this.reconciled,
      duplicates: this.duplicates,
      conflicts: this.conflicts,
      rollbacks: this.rollbacks,
      rejected: this.rejected,
      logsSent: this.logsSent,
      logsReceived: this.logsReceived,
      lastErrorCode: this.lastErrorCode,
    };
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    this.options.onChange?.(this.snapshot);
  }

  private resetMemory(): void {
    this.trusted.clear();
    this.heads.clear();
    this.seenRequests.clear();
    this.rejectAllPending("DISCOVERY_INACTIVE", "Descoberta reiniciada para outra sessão.");
    this.lastConnectedKey = "";
    this.reconciled = 0;
    this.duplicates = 0;
    this.conflicts = 0;
    this.rollbacks = 0;
    this.rejected = 0;
    this.logsSent = 0;
    this.logsReceived = 0;
    this.lastErrorCode = null;
  }

  private cancelTimer(): void {
    if (!this.timerCancel) return;
    this.timerCancel();
    this.timerCancel = null;
  }

  private scheduleTick(delayMs: number): void {
    this.cancelTimer();
    if (!this.active || this.disposed) return;
    this.timerCancel = this.options.schedule(() => {
      this.timerCancel = null;
      void this.runSync().finally(() => {
        if (this.active && !this.disposed) this.scheduleTick(this.options.syncIntervalMs);
      });
    }, delayMs);
  }

  private rejectAllPending(code: string, message: string): void {
    for (const [requestId, pending] of [...this.pending.entries()]) {
      pending.cancel();
      this.pending.delete(requestId);
      pending.reject(new CooperativeNetworkError(code, message));
    }
  }

  private recordRejected(code: string): void {
    this.rejected += 1;
    this.lastErrorCode = code;
    this.emit();
  }

  private recordError(code: string): void {
    this.lastErrorCode = code;
    this.emit();
  }

  private markSeen(requestId: string, expiresAt: number): boolean {
    if (this.seenRequests.has(requestId)) return false;
    if (this.seenRequests.size >= MAX_SEEN_REQUESTS) {
      const now = this.options.now();
      for (const [id, expiry] of [...this.seenRequests.entries()]) {
        if (expiry <= now) this.seenRequests.delete(id);
      }
      while (this.seenRequests.size >= MAX_SEEN_REQUESTS) {
        const oldest = this.seenRequests.keys().next().value;
        if (typeof oldest !== "string") break;
        this.seenRequests.delete(oldest);
      }
    }
    this.seenRequests.set(requestId, expiresAt);
    return true;
  }

  private async trustPeer(
    nodeId: string,
    publicKey: BrowserPublicJwk,
    expectedThumbprint: string | undefined,
    persist: boolean,
  ): Promise<DiscoveryTrustedPeer> {
    const normalized = normalizeDiscoveryPublicJwk(publicKey);
    if (!normalized) {
      throw new CooperativeNetworkError(
        "DISCOVERY_KEY_MISMATCH",
        "Chave pública do par de descoberta fora do contrato P-256.",
      );
    }
    const keyThumbprint = await thumbprintOf(normalized);
    if (expectedThumbprint && expectedThumbprint !== keyThumbprint) {
      throw new CooperativeNetworkError(
        "DISCOVERY_KEY_MISMATCH",
        "Thumbprint do par não confere com a chave pública recebida.",
      );
    }
    const existing = this.trusted.get(nodeId);
    if (existing) {
      if (existing.keyThumbprint !== keyThumbprint) {
        throw new CooperativeNetworkError(
          "DISCOVERY_KEY_MISMATCH",
          "Par conhecido apresentou chave pública diferente da âncora confiável.",
        );
      }
      return existing;
    }
    const peer: DiscoveryTrustedPeer = { nodeId, publicKey: normalized, keyThumbprint };
    this.trusted.set(nodeId, peer);
    if (persist) await this.persist();
    return peer;
  }

  private async trustOwnKey(local: {
    identity: PeerIdentity;
    displayName: string;
    runtimeVersion: string;
    capabilities: BrowserCapabilities;
  }): Promise<void> {
    const peer = await this.trustPeer(
      local.identity.nodeId,
      local.identity.publicJwk,
      local.identity.thumbprint,
      true,
    );
    if (peer.keyThumbprint !== local.identity.thumbprint) {
      throw new CooperativeNetworkError(
        "DISCOVERY_KEY_MISMATCH",
        "Identidade local não confere com a chave P-256 deste dispositivo.",
      );
    }
  }

  private async ensureOwnAnnouncement(local: {
    identity: PeerIdentity;
    displayName: string;
    runtimeVersion: string;
    capabilities: BrowserCapabilities;
  }): Promise<SignedDiscoveryEntry> {
    const nodeId = local.identity.nodeId;
    const now = this.options.now();
    const current = this.heads.get(nodeId);
    const fresh =
      current?.body.kind === "ANNOUNCE" &&
      current.body.displayName === local.displayName &&
      current.body.runtimeVersion === local.runtimeVersion &&
      current.body.keyThumbprint === local.identity.thumbprint &&
      sameCapabilities(current.body.capabilities, local.capabilities) &&
      current.body.expiresAt !== null &&
      current.body.expiresAt - now > this.options.announceTtlMs / 2;
    if (current && fresh) return current;
    return this.buildAnnouncement(local);
  }

  private async buildAnnouncement(local: {
    identity: PeerIdentity;
    displayName: string;
    runtimeVersion: string;
    capabilities: BrowserCapabilities;
  }): Promise<SignedDiscoveryEntry> {
    const nodeId = local.identity.nodeId;
    const current = this.heads.get(nodeId);
    if (current?.body.kind === "REVOKE") {
      throw new CooperativeNetworkError(
        "DISCOVERY_REVOKED",
        "Dispositivo revogado não publica novos anúncios de descoberta.",
      );
    }
    const version = (current?.body.version ?? 0) + 1;
    if (version > DISCOVERY_MAX_VERSION) {
      throw new CooperativeNetworkError(
        "DISCOVERY_ENTRY_INVALID",
        "Versão do log de descoberta esgotada.",
      );
    }
    const issuedAt = this.options.now();
    const entry = await createSignedDiscoveryEntry({
      privateKey: local.identity.privateKey,
      nodeId,
      version,
      kind: "ANNOUNCE",
      issuedAt,
      expiresAt: issuedAt + this.options.announceTtlMs,
      displayName: local.displayName,
      publicKey: local.identity.publicJwk,
      keyThumbprint: local.identity.thumbprint,
      capabilities: local.capabilities,
      runtimeVersion: local.runtimeVersion,
    });
    await this.mergeVerified(entry);
    return entry;
  }

  private async sendAnnouncement(
    peerNodeId: string,
    local: {
      identity: PeerIdentity;
      displayName: string;
      runtimeVersion: string;
      capabilities: BrowserCapabilities;
    },
    entry: SignedDiscoveryEntry,
  ): Promise<void> {
    const raw = await createSignedDiscoveryMessage({
      privateKey: local.identity.privateKey,
      type: "ANNOUNCE",
      requestId: newDiscoveryRequestId(),
      fromNodeId: local.identity.nodeId,
      toNodeId: peerNodeId,
      issuedAt: this.options.now(),
      entries: [entry],
    });
    if (!this.active || this.disposed) return;
    if (this.options.sendFrame(peerNodeId, raw)) {
      this.logsSent += 1;
      this.emit();
    }
  }

  private async respondWithLog(
    request: DiscoveryMessageBody,
    local: {
      identity: PeerIdentity;
      displayName: string;
      runtimeVersion: string;
      capabilities: BrowserCapabilities;
    },
  ): Promise<void> {
    await this.trustOwnKey(local);
    await this.ensureOwnAnnouncement(local);
    const now = this.options.now();
    const all = [...this.heads.values()].filter(
      (entry) =>
        entry.body.kind === "REVOKE" ||
        (entry.body.expiresAt !== null && entry.body.expiresAt > now),
    );
    const ownNodeId = local.identity.nodeId;
    all.sort((left, right) => {
      if (left.body.nodeId === ownNodeId) return -1;
      if (right.body.nodeId === ownNodeId) return 1;
      return left.body.nodeId.localeCompare(right.body.nodeId);
    });
    // Um LOG carrega no máximo 16 entradas (limite do protocolo). Com mais dispositivos o log é
    // enviado em lotes assinados com o mesmo requestId: o solicitante resolve a pendência no
    // primeiro e aceita os demais como entradas idempotentes, sem deixar nós fora da replicação.
    for (let offset = 0; offset < all.length; offset += MAX_DISCOVERY_ENTRIES_PER_MESSAGE) {
      const entries = all.slice(offset, offset + MAX_DISCOVERY_ENTRIES_PER_MESSAGE);
      const raw = await createSignedDiscoveryMessage({
        privateKey: local.identity.privateKey,
        type: "LOG",
        requestId: request.requestId,
        fromNodeId: ownNodeId,
        toNodeId: request.fromNodeId,
        issuedAt: this.options.now(),
        entries,
      });
      if (!this.active || this.disposed) return;
      if (!this.options.sendFrame(request.fromNodeId, raw)) break;
      this.logsSent += 1;
      this.emit();
    }
  }

  private async acceptEntries(entries: SignedDiscoveryEntry[]): Promise<void> {
    for (const entry of entries) {
      try {
        await this.acceptEntry(entry);
      } catch (error) {
        this.recordRejected(errorCodeOf(error, "DISCOVERY_ENTRY_INVALID"));
      }
    }
  }

  private async acceptEntry(raw: SignedDiscoveryEntry): Promise<void> {
    const nodeId = raw.body.nodeId;
    const trusted = this.trusted.get(nodeId);
    if (!trusted) {
      throw new CooperativeNetworkError(
        "DISCOVERY_UNTRUSTED_KEY",
        "Entrada de descoberta de um dispositivo sem âncora confiável.",
      );
    }
    const verified = await verifySignedDiscoveryEntry(raw, {
      nodeId,
      trustedJwk: trusted.publicKey,
      now: this.options.now(),
    });
    await this.mergeVerified(verified);
  }

  private async acceptTrustedEntry(raw: unknown, persist: boolean): Promise<void> {
    const parsed = validateDiscoveryEntryBody((raw as { body?: unknown })?.body);
    const trusted = this.trusted.get(parsed.nodeId);
    if (!trusted) {
      throw new CooperativeNetworkError(
        "DISCOVERY_UNTRUSTED_KEY",
        "Estado persistido de descoberta sem âncora confiável.",
      );
    }
    const verified = await verifySignedDiscoveryEntry(raw, {
      nodeId: parsed.nodeId,
      trustedJwk: trusted.publicKey,
      now: this.options.now(),
    });
    const outcome = await this.mergeVerified(verified, persist);
    void outcome;
  }

  private async mergeVerified(
    entry: SignedDiscoveryEntry,
    persist = true,
  ): Promise<"accepted" | "duplicate" | "conflict" | "rollback"> {
    const nodeId = entry.body.nodeId;
    const current = this.heads.get(nodeId);
    if (!current) {
      this.heads.set(nodeId, entry);
      this.reconciled += 1;
      if (persist) await this.persist();
      return "accepted";
    }
    if (entry.body.version > current.body.version) {
      if (current.body.kind === "REVOKE") {
        throw new CooperativeNetworkError(
          "DISCOVERY_REVOKED",
          "Dispositivo revogado não aceita entradas posteriores.",
        );
      }
      this.heads.set(nodeId, entry);
      this.reconciled += 1;
      if (persist) await this.persist();
      return "accepted";
    }
    if (entry.body.version === current.body.version) {
      if (entry.id === current.id) {
        this.duplicates += 1;
        return "duplicate";
      }
      this.conflicts += 1;
      if (winsTie(entry, current)) {
        this.heads.set(nodeId, entry);
        if (persist) await this.persist();
      }
      return "conflict";
    }
    this.rollbacks += 1;
    this.lastErrorCode = "DISCOVERY_ROLLBACK";
    return "rollback";
  }

  private async persist(): Promise<void> {
    const owner = this.ownerUserId;
    if (!owner || this.disposed) return;
    const state: DiscoveryStoreState = {
      version: 1,
      trusted: [...this.trusted.values()],
      entries: [...this.heads.values()],
      updatedAt: this.options.now(),
    };
    this.saveChain = this.saveChain.then(async () => {
      try {
        await this.options.store.save(owner, state);
      } catch {
        this.lastErrorCode = "DISCOVERY_STORE_UNAVAILABLE";
        this.emit();
      }
    });
    await this.saveChain;
  }
}
