import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { BrowserStorageMessage } from "@/types/application/cooperative-network/browser-storage-message";
import type { BrowserStorageRequest } from "@/types/application/cooperative-network/browser-storage-request";
import type { BrowserStorageResponse } from "@/types/application/cooperative-network/browser-storage-response";

import { CooperativeNetworkError } from "../runtime/cooperative-error";
import { generateRequestId } from "./fragment-crypto";
import {
  encodeSignedStorageEnvelope,
  isStorageResponseType,
  parseStorageEnvelope,
  verifyStorageEnvelope,
} from "./storage-protocol";

const REQUEST_TTL_MS = 60_000;
const RESPONSE_TTL_MS = 60_000;
const MAX_SEEN_REQUESTS = 1_024;

function failureResponseType(type: BrowserStorageMessage["type"]): BrowserStorageResponse["type"] {
  if (type === "PUT") return "ACK";
  if (type === "GET") return "DATA";
  if (type === "DELETE") return "DELETE_ACK";
  return "INVENTORY_RESULT";
}

/**
 * Transporte RPC assinado do canal `storage` (etapa H): envelopes `enois-storage:v1`, correlação
 * por `requestId`, timeout, rejeição de replay e respostas de falha assinadas. Não executa nada
 * recebido: só valida e entrega o corpo autenticado ao coordenador de armazenamento.
 */
export class StorageRpc {
  private readonly options: {
    getLocal: () => { nodeId: string; privateKey: CryptoKey } | null;
    getPeerJwk: (peerNodeId: string) => BrowserPublicJwk | null;
    sendFrame: (peerNodeId: string, payload: string) => boolean;
    now: () => number;
    timeoutMs: number;
    schedule: (fn: () => void, ms: number) => () => void;
    onRequest: (
      fromNodeId: string,
      message: BrowserStorageMessage,
    ) => Promise<BrowserStorageResponse>;
    onError: (code: string) => void;
  };
  private readonly pending = new Map<
    string,
    {
      peerNodeId: string;
      expectedType: BrowserStorageMessage["type"];
      resolve: (message: BrowserStorageMessage) => void;
      reject: (error: CooperativeNetworkError) => void;
      cancel: () => void;
    }
  >();
  private readonly seenRequests = new Map<string, number>();
  private active = true;

  constructor(options: {
    getLocal: () => { nodeId: string; privateKey: CryptoKey } | null;
    getPeerJwk: (peerNodeId: string) => BrowserPublicJwk | null;
    sendFrame: (peerNodeId: string, payload: string) => boolean;
    now?: () => number;
    timeoutMs?: number;
    schedule?: (fn: () => void, ms: number) => () => void;
    onRequest: (
      fromNodeId: string,
      message: BrowserStorageMessage,
    ) => Promise<BrowserStorageResponse>;
    onError: (code: string) => void;
  }) {
    this.options = {
      ...options,
      now: options.now ?? (() => Date.now()),
      timeoutMs: options.timeoutMs ?? 5_000,
      schedule:
        options.schedule ??
        ((fn, ms) => {
          const timer = setTimeout(fn, ms);
          return () => clearTimeout(timer);
        }),
    };
  }

  /** Pausa o RPC: rejeita pendências e ignora quadros até retomar. */
  pause(code: string, message: string): void {
    this.active = false;
    this.rejectAll(code, message);
  }

  resume(): void {
    this.active = true;
  }

  isActive(): boolean {
    return this.active;
  }

  /** Envia requisição assinada e aguarda resposta assinada do par conectado. */
  async request(
    peerNodeId: string,
    request: BrowserStorageRequest,
  ): Promise<BrowserStorageMessage> {
    if (!this.active) {
      throw new CooperativeNetworkError(
        "STORAGE_INACTIVE",
        "Armazenamento cooperativo pausado neste navegador.",
      );
    }
    const local = this.options.getLocal();
    if (!local) {
      throw new CooperativeNetworkError(
        "NOT_ACTIVE",
        "Ative este dispositivo para usar o armazenamento cooperativo.",
      );
    }
    if (!this.options.getPeerJwk(peerNodeId)) {
      throw new CooperativeNetworkError(
        "STORAGE_PEER_UNAVAILABLE",
        "Par P2P não está conectado para armazenamento.",
      );
    }
    const requestId = generateRequestId();
    const issuedAt = this.options.now();
    const message: BrowserStorageMessage = {
      type: request.type,
      requestId,
      fromNodeId: local.nodeId,
      toNodeId: peerNodeId,
      issuedAt,
      expiresAt: issuedAt + REQUEST_TTL_MS,
      fragmentId: request.fragmentId,
      manifest: request.manifest,
      ciphertextBase64Url: request.ciphertextBase64Url,
      status: null,
      errorCode: null,
      fragments: null,
    };
    const raw = await encodeSignedStorageEnvelope(message, local.privateKey);
    if (!this.active) {
      throw new CooperativeNetworkError(
        "STORAGE_INACTIVE",
        "Armazenamento cooperativo pausado durante a requisição.",
      );
    }
    const expectedType = failureResponseType(request.type);
    const response = new Promise<BrowserStorageMessage>((resolve, reject) => {
      const cancel = this.options.schedule(() => {
        if (!this.pending.has(requestId)) return;
        this.pending.delete(requestId);
        reject(
          new CooperativeNetworkError(
            "STORAGE_TIMEOUT",
            "Par não respondeu à operação de armazenamento no prazo.",
          ),
        );
      }, this.options.timeoutMs);
      this.pending.set(requestId, { peerNodeId, expectedType, resolve, reject, cancel });
    });
    if (!this.options.sendFrame(peerNodeId, raw)) {
      this.failPending(requestId, "STORAGE_PEER_UNAVAILABLE", "Par P2P desconectado.");
    }
    return response;
  }

  /** Valida e processa um quadro recebido do canal `storage`; erros viram estado, nunca exceção. */
  async handleFrame(fromNodeId: string, raw: string): Promise<void> {
    if (!this.active) return;
    const local = this.options.getLocal();
    if (!local) return;
    const peerJwk = this.options.getPeerJwk(fromNodeId);
    if (!peerJwk) {
      this.options.onError("STORAGE_PEER_UNAUTHORIZED");
      return;
    }
    let body: BrowserStorageMessage;
    try {
      const envelope = parseStorageEnvelope(raw);
      body = await verifyStorageEnvelope(envelope, {
        peerJwk,
        fromNodeId,
        toNodeId: local.nodeId,
        nowMs: this.options.now(),
      });
    } catch (error) {
      this.options.onError(
        error instanceof CooperativeNetworkError ? error.code : "STORAGE_MESSAGE_INVALID",
      );
      return;
    }
    if (isStorageResponseType(body.type)) {
      this.handleResponse(fromNodeId, body);
      return;
    }
    const replayKey = `${fromNodeId}\n${body.requestId}`;
    this.pruneSeen();
    if (this.seenRequests.has(replayKey)) {
      this.options.onError("STORAGE_REPLAY");
      await this.sendResponse(fromNodeId, body, this.failureResponse(body, "STORAGE_REPLAY"));
      return;
    }
    this.seenRequests.set(replayKey, body.expiresAt);
    try {
      const response = await this.options.onRequest(fromNodeId, body);
      await this.sendResponse(fromNodeId, body, response);
    } catch (error) {
      const failure =
        error instanceof CooperativeNetworkError
          ? error
          : new CooperativeNetworkError(
              "STORAGE_FAILED",
              "Falha ao processar operação de armazenamento.",
            );
      this.options.onError(failure.code);
      await this.sendResponse(fromNodeId, body, this.failureResponse(body, failure.code));
    }
  }

  private handleResponse(fromNodeId: string, body: BrowserStorageMessage): void {
    const pending = this.pending.get(body.requestId);
    if (!pending) return;
    if (pending.peerNodeId !== fromNodeId) return;
    if (pending.expectedType !== body.type) {
      this.failPending(
        body.requestId,
        "STORAGE_RESPONSE_INVALID",
        "Resposta de armazenamento inesperada.",
      );
      return;
    }
    this.pending.delete(body.requestId);
    pending.cancel();
    if (body.status === "FAILED") {
      pending.reject(
        new CooperativeNetworkError(
          body.errorCode ?? "STORAGE_FAILED",
          `Par recusou a operação de armazenamento (${body.errorCode ?? "STORAGE_FAILED"}).`,
        ),
      );
      return;
    }
    pending.resolve(body);
  }

  private failureResponse(
    request: BrowserStorageMessage,
    errorCode: string,
  ): BrowserStorageResponse {
    return {
      type: failureResponseType(request.type),
      status: "FAILED",
      fragmentId: request.fragmentId,
      manifest: null,
      ciphertextBase64Url: null,
      errorCode,
      fragments: null,
    };
  }

  private async sendResponse(
    toNodeId: string,
    request: BrowserStorageMessage,
    fields: BrowserStorageResponse,
  ): Promise<void> {
    const local = this.options.getLocal();
    if (!local) return;
    const issuedAt = this.options.now();
    const message: BrowserStorageMessage = {
      ...fields,
      requestId: request.requestId,
      fromNodeId: local.nodeId,
      toNodeId,
      issuedAt,
      expiresAt: issuedAt + RESPONSE_TTL_MS,
    };
    try {
      const raw = await encodeSignedStorageEnvelope(message, local.privateKey);
      this.options.sendFrame(toNodeId, raw);
    } catch {
      this.options.onError("STORAGE_RESPONSE_FAILED");
    }
  }

  private failPending(requestId: string, code: string, message: string): void {
    const pending = this.pending.get(requestId);
    if (!pending) return;
    this.pending.delete(requestId);
    pending.cancel();
    pending.reject(new CooperativeNetworkError(code, message));
  }

  private rejectAll(code: string, message: string): void {
    for (const requestId of [...this.pending.keys()]) {
      this.failPending(requestId, code, message);
    }
  }

  private pruneSeen(): void {
    const now = this.options.now();
    for (const [key, expiresAt] of this.seenRequests) {
      if (expiresAt <= now) this.seenRequests.delete(key);
    }
    while (this.seenRequests.size >= MAX_SEEN_REQUESTS) {
      const oldest = this.seenRequests.keys().next();
      if (oldest.done) break;
      this.seenRequests.delete(oldest.value);
    }
  }
}
