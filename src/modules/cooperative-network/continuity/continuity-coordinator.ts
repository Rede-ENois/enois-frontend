import type { BrowserContinuitySnapshot } from "@/types/application/cooperative-network/browser-continuity-snapshot";
import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { ContinuityMessageBody } from "@/types/application/cooperative-network/continuity-message-body";

import { isPeerShareablePath } from "@/lib/offline-cache";

import { CooperativeNetworkError } from "../runtime/cooperative-error";
import {
  MAX_CONTINUITY_BODY_CHARS,
  createSignedContinuityMessage,
  parseContinuityEnvelope,
  verifyContinuityEnvelope,
} from "./continuity-protocol";

const DEFAULT_REQUEST_TIMEOUT_MS = 3_000;
const MAX_SEEN_REQUESTS = 1_024;
const ERROR_CODE_PATTERN = /^[A-Z][A-Z0-9_]{1,63}$/;

function errorCodeOf(error: unknown, fallback: string): string {
  if (error instanceof CooperativeNetworkError && ERROR_CODE_PATTERN.test(error.code)) {
    return error.code;
  }
  return fallback;
}

function newContinuityRequestId(): string {
  const cryptoObject = globalThis.crypto;
  if (!cryptoObject || typeof cryptoObject.randomUUID !== "function") {
    throw new CooperativeNetworkError(
      "CRYPTO_UNAVAILABLE",
      "WebCrypto indisponível para gerar o identificador do pedido de continuidade.",
    );
  }
  return `cc_${cryptoObject.randomUUID()}`;
}

function validStoredBody(body: string | null): string | null {
  if (!body || body.length > MAX_CONTINUITY_BODY_CHARS) return null;
  try {
    JSON.parse(body);
  } catch {
    return null;
  }
  return body;
}

/**
 * Coordenador de continuidade do cache offline entre pares.
 *
 * <p>Quando a API central não responde e o cache local não tem a leitura pública, o cliente pede
 * a resposta pública (`/feed/public` ou perfil público) a todos os pares conectados no canal
 * lógico `continuity`, aceita a primeira resposta assinada e regrava a cópia no mesmo Cache
 * Storage do cache offline (escopo `shared`). O par só responde o que já tem no cache público;
 * qualquer rota privada é recusada pelo protocolo (`CONTINUITY_PATH_FORBIDDEN`).</p>
 */
export class ContinuityCoordinator {
  private readonly options: {
    now: () => number;
    schedule: (fn: () => void, ms: number) => () => void;
    timeoutMs: number;
    getLocal: () => { nodeId: string; privateKey: CryptoKey } | null;
    getConnectedPeerIds: () => string[];
    getPeerJwk: (peerNodeId: string) => BrowserPublicJwk | null;
    sendFrame: (peerNodeId: string, payload: string) => boolean;
    readSharedBody: (path: string) => Promise<string | null>;
    writeSharedBody: (path: string, body: string) => Promise<boolean>;
    onChange?: (snapshot: BrowserContinuitySnapshot) => void;
  };
  private active = false;
  private disposed = false;
  private readonly seenRequests = new Map<string, number>();
  private readonly pending = new Map<
    string,
    {
      peerNodeId: string;
      path: string;
      resolve: (body: string | null) => void;
      reject: (error: CooperativeNetworkError) => void;
      cancel: () => void;
    }
  >();
  private requestsSent = 0;
  private requestsReceived = 0;
  private responsesReceived = 0;
  private servedToPeers = 0;
  private servedFromPeers = 0;
  private misses = 0;
  private rejected = 0;
  private lastErrorCode: string | null = null;
  private snapshot: BrowserContinuitySnapshot;

  constructor(options: {
    now?: () => number;
    schedule?: (fn: () => void, ms: number) => () => void;
    timeoutMs?: number;
    getLocal: () => { nodeId: string; privateKey: CryptoKey } | null;
    getConnectedPeerIds: () => string[];
    getPeerJwk: (peerNodeId: string) => BrowserPublicJwk | null;
    sendFrame: (peerNodeId: string, payload: string) => boolean;
    readSharedBody: (path: string) => Promise<string | null>;
    writeSharedBody: (path: string, body: string) => Promise<boolean>;
    onChange?: (snapshot: BrowserContinuitySnapshot) => void;
  }) {
    this.options = {
      now: options.now ?? (() => Date.now()),
      schedule:
        options.schedule ??
        ((fn, ms) => {
          const timer = setTimeout(fn, ms);
          return () => clearTimeout(timer);
        }),
      timeoutMs: Math.max(1, options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS),
      getLocal: options.getLocal,
      getConnectedPeerIds: options.getConnectedPeerIds,
      getPeerJwk: options.getPeerJwk,
      sendFrame: options.sendFrame,
      readSharedBody: options.readSharedBody,
      writeSharedBody: options.writeSharedBody,
      onChange: options.onChange,
    };
    this.snapshot = this.buildSnapshot();
  }

  getSnapshot(): BrowserContinuitySnapshot {
    return this.buildSnapshot();
  }

  isActive(): boolean {
    return this.active;
  }

  resume(): void {
    if (this.disposed || this.active) return;
    this.active = true;
    this.emit();
  }

  pause(): void {
    const wasActive = this.active;
    this.active = false;
    this.rejectAllPending();
    if (wasActive) this.emit();
  }

  dispose(): void {
    this.disposed = true;
    this.pause();
  }

  /**
   * Busca a resposta pública em paralelo nos pares conectados e devolve a primeira que chegar;
   * grava no cache compartilhado para as próximas leituras offline.
   */
  async fetchSharedFromPeers(path: string): Promise<string | null> {
    if (!this.active || this.disposed || !isPeerShareablePath(path)) return null;
    const local = this.options.getLocal();
    if (!local) return null;
    const peers = this.options
      .getConnectedPeerIds()
      .filter((peerId) => peerId !== local.nodeId && Boolean(this.options.getPeerJwk(peerId)));
    if (peers.length === 0) return null;
    const attempts = peers.map(async (peerNodeId) => {
      const body = await this.requestFromPeer(peerNodeId, path);
      if (!body) {
        throw new CooperativeNetworkError("CONTINUITY_RESPONSE_MISSING", "Par não tem a leitura.");
      }
      return body;
    });
    try {
      const body = await Promise.any(attempts);
      await this.options.writeSharedBody(path, body).catch(() => false);
      this.servedFromPeers += 1;
      this.lastErrorCode = null;
      this.emit();
      return body;
    } catch {
      this.misses += 1;
      this.emit();
      return null;
    }
  }

  /** Pede uma leitura pública a um par conectado; resolve com o corpo JSON ou null em MISSING. */
  async requestFromPeer(peerNodeId: string, path: string): Promise<string | null> {
    if (!this.active || this.disposed) {
      throw new CooperativeNetworkError(
        "CONTINUITY_INACTIVE",
        "Continuidade entre pares pausada neste navegador.",
      );
    }
    const local = this.options.getLocal();
    if (!local) {
      throw new CooperativeNetworkError("CONTINUITY_INACTIVE", "Dispositivo sem identidade ativa.");
    }
    if (!isPeerShareablePath(path)) {
      throw new CooperativeNetworkError(
        "CONTINUITY_PATH_FORBIDDEN",
        "Somente rotas públicas do cache offline podem ser compartilhadas entre pares.",
      );
    }
    if (peerNodeId === local.nodeId || !this.options.getPeerJwk(peerNodeId)) {
      throw new CooperativeNetworkError(
        "CONTINUITY_PEER_UNAVAILABLE",
        "Par P2P indisponível para a leitura pública.",
      );
    }
    const requestId = newContinuityRequestId();
    const issuedAt = this.options.now();
    let resolvePending!: (body: string | null) => void;
    let rejectPending!: (error: CooperativeNetworkError) => void;
    const promise = new Promise<string | null>((resolve, reject) => {
      resolvePending = resolve;
      rejectPending = reject;
    });
    void promise.catch(() => undefined);
    const cancel = this.options.schedule(() => {
      const pending = this.pending.get(requestId);
      if (!pending) return;
      this.pending.delete(requestId);
      pending.reject(
        new CooperativeNetworkError("CONTINUITY_TIMEOUT", "Par não respondeu ao pedido de cache."),
      );
      this.recordError("CONTINUITY_TIMEOUT");
    }, this.options.timeoutMs);
    this.pending.set(requestId, {
      peerNodeId,
      path,
      resolve: resolvePending,
      reject: rejectPending,
      cancel,
    });
    try {
      const raw = await createSignedContinuityMessage({
        privateKey: local.privateKey,
        type: "CACHE_REQUEST",
        requestId,
        fromNodeId: local.nodeId,
        toNodeId: peerNodeId,
        issuedAt,
        path,
      });
      if (!this.active || this.disposed) {
        this.failPending(requestId, "CONTINUITY_INACTIVE", "Continuidade pausada na requisição.");
        return promise;
      }
      if (!this.options.sendFrame(peerNodeId, raw)) {
        this.failPending(
          requestId,
          "CONTINUITY_PEER_UNAVAILABLE",
          "Par P2P desconectado durante o pedido de cache.",
        );
        return promise;
      }
      this.requestsSent += 1;
      this.emit();
    } catch (error) {
      this.failPending(
        requestId,
        errorCodeOf(error, "CONTINUITY_MESSAGE_INVALID"),
        error instanceof Error ? error.message : "Pedido de cache inválido.",
      );
    }
    return promise;
  }

  /** Processa um quadro do canal `continuity`; erro nunca escapa para a sessão P2P. */
  async handleFrame(fromNodeId: string, raw: string): Promise<void> {
    if (this.disposed || !this.active) return;
    const local = this.options.getLocal();
    if (!local) return;
    const peerJwk = this.options.getPeerJwk(fromNodeId);
    if (!peerJwk) {
      this.recordRejected("CONTINUITY_PEER_UNAUTHORIZED");
      return;
    }
    let body: ContinuityMessageBody;
    try {
      const envelope = parseContinuityEnvelope(raw);
      body = await verifyContinuityEnvelope(envelope, {
        peerJwk,
        fromNodeId,
        toNodeId: local.nodeId,
        nowMs: this.options.now(),
      });
    } catch (error) {
      this.recordRejected(errorCodeOf(error, "CONTINUITY_MESSAGE_INVALID"));
      return;
    }
    if (body.type === "CACHE_REQUEST") {
      if (!this.markSeen(body.requestId, body.expiresAt)) {
        this.recordRejected("CONTINUITY_REPLAY");
        return;
      }
      this.requestsReceived += 1;
      await this.answerRequest(body, local);
      return;
    }
    this.responsesReceived += 1;
    const pending = this.pending.get(body.requestId);
    if (!pending || pending.peerNodeId !== fromNodeId || pending.path !== body.path) {
      this.recordRejected("CONTINUITY_RESPONSE_INVALID");
      return;
    }
    pending.cancel();
    this.pending.delete(body.requestId);
    if (body.status === "OK" && body.bodyText) {
      pending.resolve(body.bodyText);
    } else {
      if (body.status === "FAILED" && body.errorCode) this.lastErrorCode = body.errorCode;
      pending.resolve(null);
    }
    this.emit();
  }

  private async answerRequest(
    request: ContinuityMessageBody,
    local: { nodeId: string; privateKey: CryptoKey },
  ): Promise<void> {
    let stored: string | null;
    try {
      stored = validStoredBody(await this.options.readSharedBody(request.path));
    } catch {
      stored = null;
    }
    const status = stored ? "OK" : "MISSING";
    if (stored) this.servedToPeers += 1;
    else this.misses += 1;
    try {
      const raw = await createSignedContinuityMessage({
        privateKey: local.privateKey,
        type: "CACHE_RESPONSE",
        requestId: request.requestId,
        fromNodeId: local.nodeId,
        toNodeId: request.fromNodeId,
        issuedAt: this.options.now(),
        path: request.path,
        status,
        bodyText: stored,
      });
      if (this.active && !this.disposed) this.options.sendFrame(request.fromNodeId, raw);
    } catch (error) {
      this.recordError(errorCodeOf(error, "CONTINUITY_MESSAGE_INVALID"));
      return;
    }
    this.emit();
  }

  private failPending(requestId: string, code: string, message: string): void {
    const pending = this.pending.get(requestId);
    if (!pending) return;
    pending.cancel();
    this.pending.delete(requestId);
    pending.reject(new CooperativeNetworkError(code, message));
  }

  private rejectAllPending(): void {
    for (const [requestId, pending] of [...this.pending.entries()]) {
      pending.cancel();
      this.pending.delete(requestId);
      pending.reject(
        new CooperativeNetworkError("CONTINUITY_INACTIVE", "Continuidade pausada neste navegador."),
      );
    }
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

  private buildSnapshot(): BrowserContinuitySnapshot {
    return {
      active: this.active,
      requestsSent: this.requestsSent,
      requestsReceived: this.requestsReceived,
      responsesReceived: this.responsesReceived,
      servedToPeers: this.servedToPeers,
      servedFromPeers: this.servedFromPeers,
      misses: this.misses,
      rejected: this.rejected,
      lastErrorCode: this.lastErrorCode,
    };
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    this.options.onChange?.(this.snapshot);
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
}
