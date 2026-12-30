import type { BrowserFragmentStore } from "@/types/application/cooperative-network/browser-fragment-store";
import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { BrowserStorageBackend } from "@/types/application/cooperative-network/browser-storage-backend";
import type { BrowserStorageKeyStore } from "@/types/application/cooperative-network/browser-storage-key-store";
import type { BrowserStorageLedgerEntry } from "@/types/application/cooperative-network/browser-storage-ledger-entry";
import type { BrowserStorageLedgerStore } from "@/types/application/cooperative-network/browser-storage-ledger-store";
import type { BrowserStorageManifest } from "@/types/application/cooperative-network/browser-storage-manifest";
import type { BrowserStorageMessage } from "@/types/application/cooperative-network/browser-storage-message";
import type { BrowserStoragePutInput } from "@/types/application/cooperative-network/browser-storage-put-input";
import type { BrowserStorageReconcileReport } from "@/types/application/cooperative-network/browser-storage-reconcile-report";
import type { BrowserStorageResponse } from "@/types/application/cooperative-network/browser-storage-response";
import type { BrowserStorageSnapshot } from "@/types/application/cooperative-network/browser-storage-snapshot";
import type { BrowserStorageStoreResult } from "@/types/application/cooperative-network/browser-storage-store-result";
import type { BrowserStoredFragment } from "@/types/application/cooperative-network/browser-stored-fragment";

import { CooperativeNetworkError } from "../runtime/cooperative-error";
import {
  MAX_FRAGMENT_BYTES,
  MAX_FRAGMENT_CIPHERTEXT_BYTES,
  decryptFragment,
  encryptFragment,
  generateFragmentId,
  verifyFragmentCiphertext,
} from "./fragment-crypto";
import {
  MAX_FRAGMENT_TTL_MS,
  MAX_INVENTORY_ENTRIES,
  validateStorageManifest,
} from "./storage-protocol";
import { StorageRpc } from "./storage-rpc";

const FRAGMENT_ID_PATTERN = /^[A-Za-z0-9_-]{16,80}$/;

function isFragmentId(value: unknown): value is string {
  return typeof value === "string" && FRAGMENT_ID_PATTERN.test(value);
}

function codeOf(error: unknown, fallback: string): string {
  return error instanceof CooperativeNetworkError ? error.code : fallback;
}

function sameManifest(left: BrowserStorageManifest, right: BrowserStorageManifest): boolean {
  return (
    left.fragmentId === right.fragmentId &&
    left.ownerNodeId === right.ownerNodeId &&
    left.digestBase64Url === right.digestBase64Url &&
    left.byteLength === right.byteLength &&
    left.ivBase64Url === right.ivBase64Url &&
    left.cipher === right.cipher &&
    left.createdAt === right.createdAt &&
    left.expiresAt === right.expiresAt
  );
}

function emptyResponse(
  type: BrowserStorageResponse["type"],
  status: BrowserStorageResponse["status"],
  fragmentId: string | null,
): BrowserStorageResponse {
  return {
    type,
    status,
    fragmentId,
    manifest: null,
    ciphertextBase64Url: null,
    errorCode: null,
    fragments: null,
  };
}

/**
 * Coordenador do armazenamento cooperativo (etapa H): cifra fragmentos com AES-GCM local,
 * persiste em IndexedDB/OPFS conforme capability, replica por PUT assinado no canal `storage`,
 * recupera de pares quando o local falta/corrompe, expira/libera e reconcilia inventários.
 *
 * <p>Nada recebido é confiado: manifesto, tamanho, SHA-256, assinatura do par e expiração são
 * revalidados; a permissão temporária `STORAGE_STORE` é consumida antes de aceitar um PUT.</p>
 */
export class BrowserStorageCoordinator {
  private readonly options: {
    store: BrowserFragmentStore | null;
    backend: BrowserStorageBackend;
    keyStore: BrowserStorageKeyStore;
    ledgerStore: BrowserStorageLedgerStore;
    getLocal: () => { ownerUserId: string; nodeId: string; privateKey: CryptoKey } | null;
    canOperate: () => boolean;
    isStorageEnabled: () => boolean;
    getBytesLimit: () => number;
    consumePermission: () => Promise<void>;
    getConnectedPeers: () => string[];
    getPeerJwk: (peerNodeId: string) => BrowserPublicJwk | null;
    sendFrame: (peerNodeId: string, payload: string) => boolean;
    now: () => number;
    schedule?: (fn: () => void, ms: number) => () => void;
    onChange: (snapshot: BrowserStorageSnapshot) => void;
  };
  private readonly rpc: StorageRpc;
  private paused = true;
  private snapshot: BrowserStorageSnapshot;

  constructor(options: {
    store: BrowserFragmentStore | null;
    backend: BrowserStorageBackend;
    keyStore: BrowserStorageKeyStore;
    ledgerStore: BrowserStorageLedgerStore;
    getLocal: () => { ownerUserId: string; nodeId: string; privateKey: CryptoKey } | null;
    canOperate: () => boolean;
    isStorageEnabled: () => boolean;
    getBytesLimit: () => number;
    consumePermission: () => Promise<void>;
    getConnectedPeers: () => string[];
    getPeerJwk: (peerNodeId: string) => BrowserPublicJwk | null;
    sendFrame: (peerNodeId: string, payload: string) => boolean;
    now?: () => number;
    timeoutMs?: number;
    schedule?: (fn: () => void, ms: number) => () => void;
    onChange: (snapshot: BrowserStorageSnapshot) => void;
  }) {
    this.options = {
      ...options,
      now: options.now ?? (() => Date.now()),
    };
    this.snapshot = {
      backend: options.backend,
      available: options.store !== null && options.backend !== "unavailable",
      fragmentsStored: 0,
      bytesUsed: 0,
      bytesLimit: options.getBytesLimit(),
      uploads: 0,
      downloads: 0,
      releases: 0,
      expired: 0,
      corrupted: 0,
      reconciled: 0,
      lastErrorCode: null,
    };
    this.rpc = new StorageRpc({
      getLocal: () => {
        const local = this.options.getLocal();
        return local ? { nodeId: local.nodeId, privateKey: local.privateKey } : null;
      },
      getPeerJwk: options.getPeerJwk,
      sendFrame: options.sendFrame,
      now: this.options.now,
      timeoutMs: options.timeoutMs,
      schedule: options.schedule,
      onRequest: (fromNodeId, message) => this.handleRequest(fromNodeId, message),
      onError: (code) => this.recordError(code),
    });
    this.rpc.pause("STORAGE_INACTIVE", "Armazenamento cooperativo iniciado pausado.");
  }

  getSnapshot(): BrowserStorageSnapshot {
    return { ...this.snapshot };
  }

  /** Liga/desliga o atendimento e as requisições; pausar rejeita pendências na hora. */
  setActive(active: boolean): void {
    if (active === !this.paused) return;
    this.paused = !active;
    if (active) this.rpc.resume();
    else
      this.rpc.pause(
        "STORAGE_INACTIVE",
        "Armazenamento cooperativo pausado (aba oculta ou suspensa).",
      );
  }

  isActive(): boolean {
    return !this.paused;
  }

  /** Recebe um quadro do canal `storage` já autenticado pelo handshake P2P. */
  handleFrame(fromNodeId: string, payload: string): void {
    void this.rpc.handleFrame(fromNodeId, payload);
  }

  /** Recalcula contadores/bytes do snapshot a partir do backend local. */
  async refresh(): Promise<void> {
    this.snapshot.bytesLimit = this.options.getBytesLimit();
    const store = this.options.store;
    if (!store) {
      this.snapshot.available = false;
      this.emit();
      return;
    }
    try {
      const [count, bytes] = await Promise.all([store.count(), store.totalBytes()]);
      this.snapshot.fragmentsStored = count;
      this.snapshot.bytesUsed = bytes;
      this.snapshot.available = true;
    } catch (error) {
      this.snapshot.available = false;
      this.snapshot.lastErrorCode = codeOf(error, "STORAGE_UNAVAILABLE");
    }
    this.emit();
  }

  async storeFragment(
    ownerUserId: string,
    input: BrowserStoragePutInput,
  ): Promise<BrowserStorageStoreResult> {
    this.requireOperational();
    if (!this.options.isStorageEnabled()) {
      throw new CooperativeNetworkError(
        "STORAGE_CONSENT_REQUIRED",
        "Ative o armazenamento cooperativo e defina uma cota antes de guardar fragmentos.",
      );
    }
    if (!input || !(input.data instanceof Uint8Array)) {
      throw new CooperativeNetworkError(
        "STORAGE_FRAGMENT_INVALID",
        "Dados do fragmento inválidos.",
      );
    }
    if (input.data.byteLength > MAX_FRAGMENT_BYTES) {
      throw new CooperativeNetworkError(
        "STORAGE_FRAGMENT_TOO_LARGE",
        `Fragmento acima de ${MAX_FRAGMENT_BYTES} bytes.`,
      );
    }
    if (
      !Number.isSafeInteger(input.ttlMs) ||
      input.ttlMs <= 0 ||
      input.ttlMs > MAX_FRAGMENT_TTL_MS
    ) {
      throw new CooperativeNetworkError("STORAGE_FRAGMENT_INVALID", "TTL do fragmento inválido.");
    }
    if (input.replicas !== undefined && (!Number.isInteger(input.replicas) || input.replicas < 0)) {
      throw new CooperativeNetworkError("STORAGE_FRAGMENT_INVALID", "Número de réplicas inválido.");
    }
    const local = this.requireLocal();
    const store = this.requireStore();
    const projectedBytes = input.data.byteLength + 16;
    if (projectedBytes > MAX_FRAGMENT_CIPHERTEXT_BYTES) {
      throw new CooperativeNetworkError(
        "STORAGE_FRAGMENT_TOO_LARGE",
        "Fragmento cifrado grande demais.",
      );
    }
    const used = await this.storeCall(() => store.totalBytes());
    if (used + projectedBytes > this.options.getBytesLimit()) {
      throw new CooperativeNetworkError(
        "STORAGE_QUOTA_EXCEEDED",
        "Cota de armazenamento local esgotada para novos fragmentos.",
      );
    }
    await this.options.consumePermission();
    let key: CryptoKey;
    try {
      key = await this.options.keyStore.getOrCreate(ownerUserId);
    } catch (error) {
      this.markUnavailable(codeOf(error, "STORAGE_UNAVAILABLE"));
      throw error instanceof CooperativeNetworkError
        ? error
        : new CooperativeNetworkError(
            "STORAGE_UNAVAILABLE",
            "Chave de armazenamento indisponível.",
          );
    }
    const createdAt = this.options.now();
    const encrypted = await encryptFragment({
      key,
      ownerNodeId: local.nodeId,
      fragmentId: generateFragmentId(),
      createdAt,
      expiresAt: createdAt + input.ttlMs,
      plaintext: input.data,
    });
    const stored: BrowserStoredFragment = encrypted;
    await this.storeCall(() => store.put(local.nodeId, stored));
    const ledger = await this.loadLedger(ownerUserId);
    const entry: BrowserStorageLedgerEntry = { manifest: encrypted.manifest, peers: [] };
    ledger.push(entry);
    await this.saveLedger(ownerUserId, ledger);

    const configuredTargets = input.targetPeers
      ? [...new Set(input.targetPeers.filter((peer) => peer !== local.nodeId))]
      : this.options.getConnectedPeers().filter((peer) => peer !== local.nodeId);
    const targets =
      input.replicas === undefined ? configuredTargets : configuredTargets.slice(0, input.replicas);
    const replicatedTo: string[] = [];
    const failedPeers: string[] = [];
    for (const peerNodeId of targets) {
      try {
        const response = await this.rpc.request(peerNodeId, {
          type: "PUT",
          fragmentId: encrypted.manifest.fragmentId,
          manifest: encrypted.manifest,
          ciphertextBase64Url: encrypted.ciphertextBase64Url,
        });
        if (response.type !== "ACK" || response.status !== "STORED") {
          throw new CooperativeNetworkError(
            "STORAGE_RESPONSE_INVALID",
            "Par não confirmou o armazenamento do fragmento.",
          );
        }
        entry.peers = [...new Set([...entry.peers, peerNodeId])];
        replicatedTo.push(peerNodeId);
        this.snapshot.uploads += 1;
        await this.saveLedger(ownerUserId, ledger);
      } catch (error) {
        failedPeers.push(peerNodeId);
        this.snapshot.lastErrorCode = codeOf(error, "STORAGE_PUT_FAILED");
      }
    }
    this.snapshot.available = true;
    await this.refresh();
    return { manifest: { ...encrypted.manifest }, replicatedTo, failedPeers };
  }

  async getFragment(ownerUserId: string, fragmentId: string): Promise<Uint8Array> {
    this.requireOperational();
    if (!isFragmentId(fragmentId)) {
      throw new CooperativeNetworkError("STORAGE_FRAGMENT_INVALID", "fragmentId inválido.");
    }
    const local = this.requireLocal();
    const store = this.requireStore();
    const ledger = await this.loadLedger(ownerUserId);
    const entry = ledger.find((item) => item.manifest.fragmentId === fragmentId) ?? null;
    const key = await this.keyOrThrow(ownerUserId);
    const now = this.options.now();
    let localCorrupted = false;
    let localStored: BrowserStoredFragment | null = null;
    try {
      localStored = await this.storeCall(() => store.get(local.nodeId, fragmentId));
    } catch (error) {
      if (codeOf(error, "") !== "STORAGE_CORRUPTED") throw error;
      localCorrupted = true;
      this.snapshot.corrupted += 1;
      this.snapshot.lastErrorCode = "STORAGE_CORRUPTED";
      await this.storeCall(() => store.delete(local.nodeId, fragmentId)).catch(() => undefined);
    }
    if (localStored) {
      if (
        localStored.manifest.fragmentId !== fragmentId ||
        localStored.manifest.ownerNodeId !== local.nodeId
      ) {
        localCorrupted = true;
        this.snapshot.corrupted += 1;
        await this.storeCall(() => store.delete(local.nodeId, fragmentId));
      } else if (localStored.manifest.expiresAt <= now) {
        await this.expireOwnFragment(ownerUserId, localStored.manifest, ledger);
        throw new CooperativeNetworkError("STORAGE_FRAGMENT_EXPIRED", "Fragmento expirado.");
      } else {
        try {
          const plaintext = await decryptFragment(key, localStored);
          await this.refresh();
          return plaintext;
        } catch (error) {
          if (codeOf(error, "") !== "STORAGE_CORRUPTED") throw error;
          localCorrupted = true;
          this.snapshot.corrupted += 1;
          this.snapshot.lastErrorCode = "STORAGE_CORRUPTED";
          await this.storeCall(() => store.delete(local.nodeId, fragmentId));
        }
      }
    }

    const candidates = (entry?.peers ?? []).filter(
      (peer) => peer !== local.nodeId && this.options.getPeerJwk(peer) !== null,
    );
    let sawExpired = false;
    let lastFailure: string | null = null;
    for (const peerNodeId of candidates) {
      try {
        const response = await this.rpc.request(peerNodeId, {
          type: "GET",
          fragmentId,
          manifest: null,
          ciphertextBase64Url: null,
        });
        if (
          response.type !== "DATA" ||
          response.status !== "OK" ||
          !response.manifest ||
          !response.ciphertextBase64Url
        ) {
          throw new CooperativeNetworkError(
            "STORAGE_RESPONSE_INVALID",
            "Resposta de leitura de fragmento inválida.",
          );
        }
        if (
          response.manifest.fragmentId !== fragmentId ||
          response.manifest.ownerNodeId !== local.nodeId ||
          !sameManifest(response.manifest, entry?.manifest ?? response.manifest)
        ) {
          this.snapshot.corrupted += 1;
          throw new CooperativeNetworkError(
            "STORAGE_CORRUPTED",
            "Manifesto devolvido pelo par diverge do registro local.",
          );
        }
        if (response.manifest.expiresAt <= now) {
          sawExpired = true;
          throw new CooperativeNetworkError(
            "STORAGE_FRAGMENT_EXPIRED",
            "Fragmento expirado no par.",
          );
        }
        const downloaded: BrowserStoredFragment = {
          manifest: response.manifest,
          ciphertextBase64Url: response.ciphertextBase64Url,
        };
        const plaintext = await decryptFragment(key, downloaded);
        this.snapshot.downloads += 1;
        const used = await this.storeCall(() => store.totalBytes());
        if (used + downloaded.manifest.byteLength <= this.options.getBytesLimit()) {
          await this.storeCall(() => store.put(local.nodeId, downloaded)).catch(() => undefined);
        }
        if (!entry) {
          ledger.push({ manifest: { ...downloaded.manifest }, peers: [peerNodeId] });
        } else if (!entry.peers.includes(peerNodeId)) {
          entry.peers = [...entry.peers, peerNodeId];
        }
        await this.saveLedger(ownerUserId, ledger);
        await this.refresh();
        return plaintext;
      } catch (error) {
        const code = codeOf(error, "STORAGE_GET_FAILED");
        lastFailure = code;
        if (code === "STORAGE_FRAGMENT_EXPIRED" || code === "STORAGE_FRAGMENT_NOT_FOUND") {
          sawExpired = sawExpired || code === "STORAGE_FRAGMENT_EXPIRED";
        } else if (code === "STORAGE_CORRUPTED") {
          this.snapshot.lastErrorCode = code;
        }
      }
    }
    if (entry && (sawExpired || entry.manifest.expiresAt <= now)) {
      await this.removeLedgerEntry(ownerUserId, ledger, entry);
      this.snapshot.expired += 1;
      this.snapshot.lastErrorCode = "STORAGE_FRAGMENT_EXPIRED";
      await this.refresh();
      throw new CooperativeNetworkError("STORAGE_FRAGMENT_EXPIRED", "Fragmento expirado.");
    }
    const code = localCorrupted
      ? "STORAGE_CORRUPTED"
      : (lastFailure ?? "STORAGE_FRAGMENT_NOT_FOUND");
    this.snapshot.lastErrorCode = code;
    await this.refresh();
    throw new CooperativeNetworkError(
      code,
      localCorrupted
        ? "Fragmento local corrompido e sem réplica válida conectada."
        : "Fragmento não encontrado em cópia local ou em pares conectados.",
    );
  }

  async releaseFragment(ownerUserId: string, fragmentId: string): Promise<void> {
    this.requireOperational();
    if (!isFragmentId(fragmentId)) {
      throw new CooperativeNetworkError("STORAGE_FRAGMENT_INVALID", "fragmentId inválido.");
    }
    const local = this.requireLocal();
    const store = this.requireStore();
    const ledger = await this.loadLedger(ownerUserId);
    const entry = ledger.find((item) => item.manifest.fragmentId === fragmentId) ?? null;
    const peers = (entry?.peers ?? []).filter(
      (peer) => peer !== local.nodeId && this.options.getPeerJwk(peer) !== null,
    );
    let releasedAny = false;
    for (const peerNodeId of peers) {
      if (await this.deleteRemote(peerNodeId, fragmentId)) {
        this.snapshot.releases += 1;
        releasedAny = true;
      }
    }
    const removed = await this.storeCall(() => store.delete(local.nodeId, fragmentId));
    if (removed) {
      this.snapshot.releases += 1;
      releasedAny = true;
    }
    if (entry) {
      await this.removeLedgerEntry(ownerUserId, ledger, entry);
      releasedAny = true;
    }
    if (releasedAny) await this.refresh();
  }

  async listFragments(ownerUserId: string): Promise<BrowserStorageManifest[]> {
    this.requireOperational();
    const local = this.requireLocal();
    const store = this.requireStore();
    await this.sweepExpiredInternal(ownerUserId, local, store);
    const manifests = await this.storeCall(() => store.list(local.nodeId));
    return manifests
      .filter((manifest) => manifest.expiresAt > this.options.now())
      .map((manifest) => ({ ...manifest }));
  }

  async sweepExpired(ownerUserId: string): Promise<number> {
    this.requireOperational();
    const local = this.requireLocal();
    const store = this.requireStore();
    const removed = await this.sweepExpiredInternal(ownerUserId, local, store);
    await this.refresh();
    return removed;
  }

  async reconcileWithPeer(
    ownerUserId: string,
    peerNodeId: string,
  ): Promise<BrowserStorageReconcileReport> {
    this.requireOperational();
    if (!this.options.isStorageEnabled()) {
      throw new CooperativeNetworkError(
        "STORAGE_CONSENT_REQUIRED",
        "Ative o armazenamento cooperativo antes de reconciliar fragmentos.",
      );
    }
    const local = this.requireLocal();
    if (!peerNodeId || peerNodeId === local.nodeId) {
      throw new CooperativeNetworkError(
        "STORAGE_PEER_UNAVAILABLE",
        "Par de reconciliação inválido.",
      );
    }
    const store = this.requireStore();
    const now = this.options.now();
    const report: BrowserStorageReconcileReport = {
      peerNodeId,
      checked: 0,
      uploaded: 0,
      released: 0,
      conflicts: 0,
      expired: 0,
      failed: 0,
    };
    let inventory: BrowserStorageMessage;
    try {
      inventory = await this.rpc.request(peerNodeId, {
        type: "INVENTORY",
        fragmentId: null,
        manifest: null,
        ciphertextBase64Url: null,
      });
    } catch (error) {
      this.snapshot.lastErrorCode = codeOf(error, "STORAGE_RECONCILE_FAILED");
      this.emit();
      throw error instanceof CooperativeNetworkError
        ? error
        : new CooperativeNetworkError(
            "STORAGE_RECONCILE_FAILED",
            "Falha ao consultar inventário do par.",
          );
    }
    if (
      inventory.type !== "INVENTORY_RESULT" ||
      inventory.status !== "OK" ||
      !inventory.fragments
    ) {
      throw new CooperativeNetworkError(
        "STORAGE_RESPONSE_INVALID",
        "Inventário do par fora do contrato.",
      );
    }
    const remoteLive = new Map<string, BrowserStorageManifest>();
    const remoteExpired: BrowserStorageManifest[] = [];
    for (const candidate of inventory.fragments) {
      let manifest: BrowserStorageManifest;
      try {
        manifest = validateStorageManifest(candidate);
      } catch {
        report.failed += 1;
        continue;
      }
      if (manifest.ownerNodeId !== local.nodeId) {
        report.failed += 1;
        continue;
      }
      if (manifest.expiresAt <= now) remoteExpired.push(manifest);
      else remoteLive.set(manifest.fragmentId, manifest);
    }

    const ledger = await this.loadLedger(ownerUserId);
    const liveEntries = new Map<string, BrowserStorageLedgerEntry>();
    const expiredEntries: BrowserStorageLedgerEntry[] = [];
    for (const entry of ledger) {
      if (entry.manifest.expiresAt <= now) expiredEntries.push(entry);
      else liveEntries.set(entry.manifest.fragmentId, entry);
    }
    const handled = new Set<string>();
    for (const entry of expiredEntries) {
      report.checked += 1;
      report.expired += 1;
      handled.add(entry.manifest.fragmentId);
      await this.storeCall(() => store.delete(local.nodeId, entry.manifest.fragmentId)).catch(
        () => undefined,
      );
      if (
        remoteLive.has(entry.manifest.fragmentId) ||
        remoteExpired.some((item) => item.fragmentId === entry.manifest.fragmentId)
      ) {
        if (await this.deleteRemote(peerNodeId, entry.manifest.fragmentId)) {
          this.snapshot.releases += 1;
        } else {
          report.failed += 1;
        }
      }
    }
    for (const manifest of remoteExpired) {
      if (handled.has(manifest.fragmentId)) continue;
      report.checked += 1;
      report.expired += 1;
      handled.add(manifest.fragmentId);
      if (await this.deleteRemote(peerNodeId, manifest.fragmentId)) {
        this.snapshot.releases += 1;
      } else {
        report.failed += 1;
      }
    }

    for (const [fragmentId, entry] of liveEntries) {
      if (!entry.peers.includes(peerNodeId)) continue;
      report.checked += 1;
      handled.add(fragmentId);
      const remote = remoteLive.get(fragmentId);
      if (remote && sameManifest(remote, entry.manifest)) continue;
      if (remote) {
        report.conflicts += 1;
        if (await this.deleteRemote(peerNodeId, fragmentId)) {
          this.snapshot.releases += 1;
        } else {
          report.failed += 1;
          continue;
        }
      }
      const localStored = await this.storeCall(() => store.get(local.nodeId, fragmentId));
      if (!localStored) {
        report.failed += 1;
        this.snapshot.lastErrorCode = "STORAGE_FRAGMENT_NOT_FOUND";
        continue;
      }
      try {
        await verifyFragmentCiphertext(localStored.manifest, localStored.ciphertextBase64Url);
      } catch {
        this.snapshot.corrupted += 1;
        report.failed += 1;
        this.snapshot.lastErrorCode = "STORAGE_CORRUPTED";
        continue;
      }
      const uploaded = await this.putRemote(peerNodeId, localStored);
      if (uploaded) {
        report.uploaded += 1;
        this.snapshot.uploads += 1;
      } else {
        report.failed += 1;
      }
    }

    for (const [fragmentId] of remoteLive) {
      if (handled.has(fragmentId)) continue;
      report.checked += 1;
      handled.add(fragmentId);
      if (await this.deleteRemote(peerNodeId, fragmentId)) {
        report.released += 1;
        this.snapshot.releases += 1;
      } else {
        report.failed += 1;
      }
    }

    const remaining = ledger.filter(
      (entry) => entry.manifest.expiresAt > now && liveEntries.has(entry.manifest.fragmentId),
    );
    await this.saveLedger(ownerUserId, remaining);
    this.snapshot.expired += report.expired;
    this.snapshot.reconciled += report.uploaded + report.released;
    await this.refresh();
    return report;
  }

  /** Apaga tudo o que este nó guardava (revogação/descarte): fragmentos, ledger e chaves. */
  async clearAll(): Promise<void> {
    const store = this.options.store;
    try {
      if (store) await store.clearAll();
    } catch {
      this.snapshot.lastErrorCode = "STORAGE_UNAVAILABLE";
    }
    try {
      await this.options.keyStore.clearAll();
    } catch {
      this.snapshot.lastErrorCode = "STORAGE_UNAVAILABLE";
    }
    try {
      await this.options.ledgerStore.clearAll();
    } catch {
      this.snapshot.lastErrorCode = "STORAGE_LEDGER_UNAVAILABLE";
    }
    this.snapshot.fragmentsStored = 0;
    this.snapshot.bytesUsed = 0;
    this.emit();
  }

  private async handleRequest(
    fromNodeId: string,
    message: BrowserStorageMessage,
  ): Promise<BrowserStorageResponse> {
    if (!this.options.canOperate()) {
      throw new CooperativeNetworkError(
        "STORAGE_INACTIVE",
        "Armazenamento cooperativo não está operante neste navegador.",
      );
    }
    const store = this.requireStore();
    switch (message.type) {
      case "PUT":
        return this.handlePut(fromNodeId, message, store);
      case "GET":
        return this.handleGet(fromNodeId, message, store);
      case "DELETE":
        return this.handleDelete(fromNodeId, message, store);
      case "INVENTORY":
        return this.handleInventory(fromNodeId, store);
      default:
        throw new CooperativeNetworkError("STORAGE_MESSAGE_INVALID", "Requisição desconhecida.");
    }
  }

  private async handlePut(
    fromNodeId: string,
    message: BrowserStorageMessage,
    store: BrowserFragmentStore,
  ): Promise<BrowserStorageResponse> {
    if (!this.options.isStorageEnabled()) {
      throw new CooperativeNetworkError(
        "STORAGE_CONSENT_REQUIRED",
        "Armazenamento cooperativo desligado ou sem cota neste dispositivo.",
      );
    }
    if (!message.manifest || !message.ciphertextBase64Url || !message.fragmentId) {
      throw new CooperativeNetworkError("STORAGE_MESSAGE_INVALID", "PUT incompleto.");
    }
    const manifest = message.manifest;
    if (manifest.ownerNodeId !== fromNodeId || manifest.fragmentId !== message.fragmentId) {
      throw new CooperativeNetworkError("STORAGE_MESSAGE_INVALID", "PUT de fragmento alheio.");
    }
    if (manifest.expiresAt <= this.options.now()) {
      throw new CooperativeNetworkError(
        "STORAGE_FRAGMENT_EXPIRED",
        "PUT de fragmento já expirado.",
      );
    }
    await verifyFragmentCiphertext(manifest, message.ciphertextBase64Url);
    const existing = await this.storeCall(() => store.get(fromNodeId, manifest.fragmentId));
    if (
      existing &&
      (existing.manifest.digestBase64Url !== manifest.digestBase64Url ||
        existing.manifest.byteLength !== manifest.byteLength ||
        existing.manifest.ivBase64Url !== manifest.ivBase64Url)
    ) {
      throw new CooperativeNetworkError(
        "STORAGE_FRAGMENT_CONFLICT",
        "Fragmento com o mesmo id lógico e conteúdo divergente.",
      );
    }
    if (
      existing &&
      existing.manifest.digestBase64Url === manifest.digestBase64Url &&
      existing.manifest.byteLength === manifest.byteLength &&
      existing.manifest.ivBase64Url === manifest.ivBase64Url &&
      existing.manifest.expiresAt === manifest.expiresAt &&
      existing.ciphertextBase64Url === message.ciphertextBase64Url
    ) {
      return { ...emptyResponse("ACK", "STORED", manifest.fragmentId) };
    }
    const used = await this.storeCall(() => store.totalBytes());
    const delta = existing ? 0 : manifest.byteLength;
    if (used + delta > this.options.getBytesLimit()) {
      throw new CooperativeNetworkError(
        "STORAGE_QUOTA_EXCEEDED",
        "Cota local esgotada; fragmento remoto recusado.",
      );
    }
    await this.options.consumePermission();
    await this.storeCall(() =>
      store.put(fromNodeId, {
        manifest: { ...manifest },
        ciphertextBase64Url: message.ciphertextBase64Url!,
      }),
    );
    await this.refresh();
    return {
      ...emptyResponse("ACK", "STORED", manifest.fragmentId),
    };
  }

  private async handleGet(
    fromNodeId: string,
    message: BrowserStorageMessage,
    store: BrowserFragmentStore,
  ): Promise<BrowserStorageResponse> {
    if (!message.fragmentId) {
      throw new CooperativeNetworkError("STORAGE_MESSAGE_INVALID", "GET sem fragmentId.");
    }
    const stored = await this.storeCall(() => store.get(fromNodeId, message.fragmentId!));
    if (!stored) {
      throw new CooperativeNetworkError(
        "STORAGE_FRAGMENT_NOT_FOUND",
        "Fragmento não armazenado aqui.",
      );
    }
    if (
      stored.manifest.ownerNodeId !== fromNodeId ||
      stored.manifest.fragmentId !== message.fragmentId
    ) {
      this.snapshot.corrupted += 1;
      throw new CooperativeNetworkError("STORAGE_CORRUPTED", "Registro local com dono divergente.");
    }
    if (stored.manifest.expiresAt <= this.options.now()) {
      await this.storeCall(() => store.delete(fromNodeId, message.fragmentId!));
      this.snapshot.expired += 1;
      await this.refresh();
      throw new CooperativeNetworkError("STORAGE_FRAGMENT_EXPIRED", "Fragmento expirado neste nó.");
    }
    try {
      await verifyFragmentCiphertext(stored.manifest, stored.ciphertextBase64Url);
    } catch (error) {
      this.snapshot.corrupted += 1;
      await this.storeCall(() => store.delete(fromNodeId, message.fragmentId!)).catch(
        () => undefined,
      );
      await this.refresh();
      throw error;
    }
    return {
      ...emptyResponse("DATA", "OK", message.fragmentId),
      manifest: { ...stored.manifest },
      ciphertextBase64Url: stored.ciphertextBase64Url,
    };
  }

  private async handleDelete(
    fromNodeId: string,
    message: BrowserStorageMessage,
    store: BrowserFragmentStore,
  ): Promise<BrowserStorageResponse> {
    if (!message.fragmentId) {
      throw new CooperativeNetworkError("STORAGE_MESSAGE_INVALID", "DELETE sem fragmentId.");
    }
    const removed = await this.storeCall(() => store.delete(fromNodeId, message.fragmentId!));
    if (removed) {
      this.snapshot.releases += 1;
      await this.refresh();
    }
    return { ...emptyResponse("DELETE_ACK", "RELEASED", message.fragmentId) };
  }

  private async handleInventory(
    fromNodeId: string,
    store: BrowserFragmentStore,
  ): Promise<BrowserStorageResponse> {
    const now = this.options.now();
    const manifests = await this.storeCall(() => store.list(fromNodeId));
    const live: BrowserStorageManifest[] = [];
    for (const manifest of manifests) {
      if (manifest.expiresAt <= now) {
        await this.storeCall(() => store.delete(fromNodeId, manifest.fragmentId)).catch(
          () => undefined,
        );
        this.snapshot.expired += 1;
        continue;
      }
      live.push({ ...manifest });
    }
    if (live.length !== manifests.length) await this.refresh();
    return {
      ...emptyResponse("INVENTORY_RESULT", "OK", null),
      fragments: live.slice(0, MAX_INVENTORY_ENTRIES),
    };
  }

  private async putRemote(peerNodeId: string, stored: BrowserStoredFragment): Promise<boolean> {
    try {
      const response = await this.rpc.request(peerNodeId, {
        type: "PUT",
        fragmentId: stored.manifest.fragmentId,
        manifest: stored.manifest,
        ciphertextBase64Url: stored.ciphertextBase64Url,
      });
      return response.type === "ACK" && response.status === "STORED";
    } catch (error) {
      this.snapshot.lastErrorCode = codeOf(error, "STORAGE_PUT_FAILED");
      return false;
    }
  }

  private async deleteRemote(peerNodeId: string, fragmentId: string): Promise<boolean> {
    try {
      const response = await this.rpc.request(peerNodeId, {
        type: "DELETE",
        fragmentId,
        manifest: null,
        ciphertextBase64Url: null,
      });
      return response.type === "DELETE_ACK" && response.status === "RELEASED";
    } catch (error) {
      this.snapshot.lastErrorCode = codeOf(error, "STORAGE_DELETE_FAILED");
      return false;
    }
  }

  private async sweepExpiredInternal(
    ownerUserId: string,
    local: { ownerUserId: string; nodeId: string; privateKey: CryptoKey },
    store: BrowserFragmentStore,
  ): Promise<number> {
    const now = this.options.now();
    const ledger = await this.loadLedger(ownerUserId);
    let ledgerChanged = false;
    const expiredOwn = await this.storeCall(() => store.list(local.nodeId));
    for (const manifest of expiredOwn) {
      if (manifest.expiresAt > now) continue;
      const entry = ledger.find((item) => item.manifest.fragmentId === manifest.fragmentId);
      if (entry) {
        for (const peerNodeId of entry.peers) {
          if (peerNodeId === local.nodeId || !this.options.getPeerJwk(peerNodeId)) continue;
          if (await this.deleteRemote(peerNodeId, manifest.fragmentId)) {
            this.snapshot.releases += 1;
          }
        }
        ledger.splice(ledger.indexOf(entry), 1);
        ledgerChanged = true;
      }
    }
    for (const entry of [...ledger]) {
      if (entry.manifest.expiresAt <= now) {
        ledger.splice(ledger.indexOf(entry), 1);
        ledgerChanged = true;
      }
    }
    if (ledgerChanged) await this.saveLedger(ownerUserId, ledger);
    const removed = await this.storeCall(() => store.sweepExpired(now));
    if (removed > 0) this.snapshot.expired += removed;
    if (removed > 0 || ledgerChanged) await this.refresh();
    return removed;
  }

  private async expireOwnFragment(
    ownerUserId: string,
    manifest: BrowserStorageManifest,
    ledger: BrowserStorageLedgerEntry[],
  ): Promise<void> {
    const local = this.requireLocal();
    const store = this.requireStore();
    await this.storeCall(() => store.delete(local.nodeId, manifest.fragmentId));
    const entry = ledger.find((item) => item.manifest.fragmentId === manifest.fragmentId);
    if (entry) {
      for (const peerNodeId of entry.peers) {
        if (peerNodeId === local.nodeId || !this.options.getPeerJwk(peerNodeId)) continue;
        if (await this.deleteRemote(peerNodeId, manifest.fragmentId)) {
          this.snapshot.releases += 1;
        }
      }
      await this.removeLedgerEntry(ownerUserId, ledger, entry);
    }
    this.snapshot.expired += 1;
    this.snapshot.lastErrorCode = "STORAGE_FRAGMENT_EXPIRED";
    await this.refresh();
  }

  private async removeLedgerEntry(
    ownerUserId: string,
    ledger: BrowserStorageLedgerEntry[],
    entry: BrowserStorageLedgerEntry,
  ): Promise<void> {
    const index = ledger.indexOf(entry);
    if (index >= 0) ledger.splice(index, 1);
    await this.saveLedger(ownerUserId, ledger);
  }

  private async loadLedger(ownerUserId: string): Promise<BrowserStorageLedgerEntry[]> {
    let raw: BrowserStorageLedgerEntry[];
    try {
      raw = await this.options.ledgerStore.load(ownerUserId);
    } catch {
      this.snapshot.lastErrorCode = "STORAGE_LEDGER_UNAVAILABLE";
      this.emit();
      return [];
    }
    const entries: BrowserStorageLedgerEntry[] = [];
    for (const item of raw) {
      try {
        const manifest = validateStorageManifest(item.manifest);
        const peers = Array.isArray(item.peers)
          ? item.peers.filter((peer): peer is string => typeof peer === "string")
          : [];
        entries.push({ manifest, peers: [...new Set(peers)] });
      } catch {
        this.snapshot.corrupted += 1;
      }
    }
    return entries;
  }

  private async saveLedger(
    ownerUserId: string,
    entries: BrowserStorageLedgerEntry[],
  ): Promise<void> {
    try {
      await this.options.ledgerStore.save(ownerUserId, entries);
    } catch {
      this.snapshot.lastErrorCode = "STORAGE_LEDGER_UNAVAILABLE";
      this.emit();
    }
  }

  private requireOperational(): void {
    if (this.paused || !this.options.canOperate()) {
      throw new CooperativeNetworkError(
        "STORAGE_INACTIVE",
        "Armazenamento cooperativo pausado ou fora do ciclo ativo da aba.",
      );
    }
  }

  private requireLocal(): { ownerUserId: string; nodeId: string; privateKey: CryptoKey } {
    const local = this.options.getLocal();
    if (!local) {
      throw new CooperativeNetworkError(
        "NOT_ACTIVE",
        "Ative este dispositivo para usar o armazenamento cooperativo.",
      );
    }
    return local;
  }

  private requireStore(): BrowserFragmentStore {
    const store = this.options.store;
    if (!store || this.snapshot.backend === "unavailable") {
      this.snapshot.available = false;
      this.snapshot.lastErrorCode = "STORAGE_UNAVAILABLE";
      this.emit();
      throw new CooperativeNetworkError(
        "STORAGE_UNAVAILABLE",
        "Nenhum backend de armazenamento cooperativo disponível neste navegador.",
      );
    }
    return store;
  }

  private async keyOrThrow(ownerUserId: string): Promise<CryptoKey> {
    try {
      return await this.options.keyStore.getOrCreate(ownerUserId);
    } catch (error) {
      this.markUnavailable(codeOf(error, "STORAGE_UNAVAILABLE"));
      throw error instanceof CooperativeNetworkError
        ? error
        : new CooperativeNetworkError(
            "STORAGE_UNAVAILABLE",
            "Chave de armazenamento indisponível.",
          );
    }
  }

  private async storeCall<T>(fn: (store: BrowserFragmentStore) => Promise<T>): Promise<T> {
    const store = this.requireStore();
    try {
      const result = await fn(store);
      this.snapshot.available = true;
      return result;
    } catch (error) {
      const code = codeOf(error, "STORAGE_UNAVAILABLE");
      if (code === "STORAGE_UNAVAILABLE") {
        this.snapshot.available = false;
        this.snapshot.lastErrorCode = code;
        this.emit();
        throw error instanceof CooperativeNetworkError
          ? error
          : new CooperativeNetworkError(
              "STORAGE_UNAVAILABLE",
              "Falha no backend de armazenamento.",
            );
      }
      throw error instanceof CooperativeNetworkError
        ? error
        : new CooperativeNetworkError("STORAGE_UNAVAILABLE", "Falha no backend de armazenamento.");
    }
  }

  private markUnavailable(code: string): void {
    this.snapshot.available = false;
    this.snapshot.lastErrorCode = code;
    this.emit();
  }

  private recordError(code: string): void {
    this.snapshot.lastErrorCode = code;
    this.emit();
  }

  private emit(): void {
    this.options.onChange({ ...this.snapshot });
  }
}
