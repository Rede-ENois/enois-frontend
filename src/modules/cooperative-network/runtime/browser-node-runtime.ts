import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";
import type { BrowserConsumedPermission } from "@/types/application/cooperative-network/browser-consumed-permission";
import type { BrowserCredential } from "@/types/application/cooperative-network/browser-credential";
import type { BrowserDeviceIdentity } from "@/types/application/cooperative-network/browser-device-identity";
import type { BrowserDiscoveredPeer } from "@/types/application/cooperative-network/browser-discovered-peer";
import type { BrowserDiscoveryStore } from "@/types/application/cooperative-network/browser-discovery-store";
import type { BrowserExecutionJob } from "@/types/application/cooperative-network/browser-execution-job";
import type { BrowserExecutionPolicy } from "@/types/application/cooperative-network/browser-execution-policy";
import type { BrowserExecutionStore } from "@/types/application/cooperative-network/browser-execution-store";
import type { BrowserFragmentStore } from "@/types/application/cooperative-network/browser-fragment-store";
import type { BrowserHeartbeat } from "@/types/application/cooperative-network/browser-heartbeat";
import type { BrowserIdentityStore } from "@/types/application/cooperative-network/browser-identity-store";
import type { BrowserNode } from "@/types/application/cooperative-network/browser-node";
import type { BrowserNodeApi } from "@/types/application/cooperative-network/browser-node-api";
import type { BrowserNodeLimits } from "@/types/application/cooperative-network/browser-node-limits";
import type { BrowserPeer } from "@/types/application/cooperative-network/browser-peer";
import type { BrowserPermission } from "@/types/application/cooperative-network/browser-permission";
import type { BrowserPermissionScope } from "@/types/application/cooperative-network/browser-permission-scope";
import type { BrowserRemoteTaskInput } from "@/types/application/cooperative-network/browser-remote-task-input";
import type { BrowserRemoteTaskResult } from "@/types/application/cooperative-network/browser-remote-task-result";
import type { BrowserRuntimeSnapshot } from "@/types/application/cooperative-network/browser-runtime-snapshot";
import type { BrowserSecurityState } from "@/types/application/cooperative-network/browser-security-state";
import type { BrowserSecurityStore } from "@/types/application/cooperative-network/browser-security-store";
import type { BrowserStorageBackend } from "@/types/application/cooperative-network/browser-storage-backend";
import type { BrowserStorageKeyStore } from "@/types/application/cooperative-network/browser-storage-key-store";
import type { BrowserStorageLedgerStore } from "@/types/application/cooperative-network/browser-storage-ledger-store";
import type { BrowserStorageManifest } from "@/types/application/cooperative-network/browser-storage-manifest";
import type { BrowserStoragePutInput } from "@/types/application/cooperative-network/browser-storage-put-input";
import type { BrowserStorageReconcileReport } from "@/types/application/cooperative-network/browser-storage-reconcile-report";
import type { BrowserStorageStoreResult } from "@/types/application/cooperative-network/browser-storage-store-result";
import type { BrowserTaskEnvelope } from "@/types/application/cooperative-network/browser-task-envelope";
import type { BrowserWorkerFactory } from "@/types/application/cooperative-network/browser-worker-factory";
import type { GeneratedDeviceKey } from "@/types/application/cooperative-network/generated-device-key";
import type { PeerChannel } from "@/types/application/cooperative-network/peer-channel";
import type { PeerIdentity } from "@/types/application/cooperative-network/peer-identity";
import type { PeerTransportFactory } from "@/types/application/cooperative-network/peer-transport-factory";

import {
  isPeerShareablePath,
  readSharedOfflineBody,
  storeSharedOfflineBody,
} from "@/lib/offline-cache";

import { detectCapabilities, supportsBrowserIdentity } from "../capabilities/detect-capabilities";
import { ContinuityCoordinator } from "../continuity/continuity-coordinator";
import { DiscoveryCoordinator } from "../discovery/discovery-coordinator";
import { IndexedDbBrowserDiscoveryStore } from "../discovery/indexeddb-discovery-store";
import { MemoryBrowserDiscoveryStore } from "../discovery/memory-discovery-store";
import { BrowserTaskExecutor } from "../execution/browser-task-executor";
import { createBrowserExecutionLocks } from "../execution/execution-locks";
import { DEFAULT_EXECUTION_POLICY } from "../execution/execution-policy";
import { MemoryBrowserExecutionStore } from "../execution/memory-execution-store";
import { createBrowserWorker } from "../execution/worker-factory";
import { generateDeviceKey, signChallengePayload } from "../identity/device-key";
import { PeerNetwork } from "../p2p/peer-network";
import { createWebRtcTransportFactory } from "../p2p/web-rtc-transport";
import { RemoteTaskCoordinator } from "../remote/remote-task-coordinator";
import { MemoryBrowserSecurityStore } from "../security/memory-security-store";
import { IndexedDbBrowserFragmentStore } from "../storage/indexeddb-fragment-store";
import { IndexedDbBrowserStorageKeyStore } from "../storage/indexeddb-key-store";
import { IndexedDbBrowserStorageLedgerStore } from "../storage/indexeddb-ledger-store";
import { MemoryBrowserStorageKeyStore } from "../storage/memory-fragment-store";
import { MemoryBrowserStorageLedgerStore } from "../storage/memory-ledger-store";
import { OpfsBrowserFragmentStore } from "../storage/opfs-fragment-store";
import { BrowserStorageCoordinator } from "../storage/storage-coordinator";
import { CooperativeNetworkError } from "./cooperative-error";

export const BROWSER_RUNTIME_VERSION = "0.1.0";
export const MAX_STORAGE_MB = 1_048_576;
export const MAX_BANDWIDTH_MBPS = 10_000;
export const HEARTBEAT_INTERVAL_MS = 60_000;
export const RENEW_WINDOW_MS = 120_000;
export const DEFAULT_BROWSER_LIMITS: BrowserNodeLimits = {
  storageMb: 256,
  bandwidthMbps: 5,
  processingEnabled: false,
  storageEnabled: false,
};
export const DEFAULT_DISPLAY_NAME = "Este navegador";

export function validateLimits(limits: BrowserNodeLimits): BrowserNodeLimits {
  const valid =
    Number.isInteger(limits.storageMb) &&
    limits.storageMb >= 0 &&
    limits.storageMb <= MAX_STORAGE_MB &&
    Number.isInteger(limits.bandwidthMbps) &&
    limits.bandwidthMbps >= 0 &&
    limits.bandwidthMbps <= MAX_BANDWIDTH_MBPS &&
    typeof limits.processingEnabled === "boolean" &&
    typeof limits.storageEnabled === "boolean";
  if (!valid) {
    throw new CooperativeNetworkError(
      "LIMITS_INVALID",
      "Limites fora da faixa permitida: armazenamento e banda precisam ser números inteiros não negativos.",
    );
  }
  return { ...limits };
}

function errorStatus(error: unknown): number | null {
  if (error && typeof error === "object" && "status" in error) {
    const value = (error as { status?: unknown }).status;
    if (typeof value === "number") return value;
  }
  return null;
}

function errorCode(error: unknown): string | null {
  if (error && typeof error === "object" && "code" in error) {
    const value = (error as { code?: unknown }).code;
    if (typeof value === "string") return value;
  }
  return null;
}

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "Falha ao falar com o servidor.";
}

function peerIdentityOf(identity: BrowserDeviceIdentity): PeerIdentity {
  if (!identity.nodeId) {
    throw new CooperativeNetworkError(
      "NOT_REGISTERED",
      "Dispositivo sem identificador para a rede P2P.",
    );
  }
  return {
    nodeId: identity.nodeId,
    privateKey: identity.privateKey,
    publicJwk: identity.publicJwk,
    thumbprint: identity.thumbprint,
  };
}

/**
 * Runtime de identidade do nó BROWSER (Etapa B).
 *
 * Separado de React e da sessão do app: recebe a porta HTTP, o store local e o relógio, e decide
 * sozinho o ciclo de vida. Regras que importam:
 *
 * - Nada acontece sem `activate` explícito e persistido (`optedIn`); recarregar a página retoma
 *   apenas o que a pessoa já autorizou.
 * - A chave privada nasce não exportável e nunca sai do store local; a credencial bearer é curta e
 *   renovada só com nova assinatura de desafio (`RENEW`).
 * - Heartbeat roda só enquanto a aba está visível e com opt-in: nada de Service Worker nem de
 *   promessa de disponibilidade permanente.
 * - Revogação (local ou descoberta no servidor) para o loop na hora e bloqueia novas operações.
 */
export class BrowserNodeRuntime {
  private readonly api: BrowserNodeApi;
  private readonly store: BrowserIdentityStore;
  private readonly capabilities: BrowserCapabilities;
  private readonly now: () => number;
  private readonly runtimeVersion: string;
  private readonly heartbeatIntervalMs: number;
  private readonly renewWindowMs: number;
  private readonly isVisible: () => boolean;
  private readonly executionPolicy: BrowserExecutionPolicy;
  private readonly executor: BrowserTaskExecutor;
  private readonly securityStore: BrowserSecurityStore;
  private readonly network: PeerNetwork;
  private readonly remote: RemoteTaskCoordinator;
  private readonly discovery: DiscoveryCoordinator;
  private readonly continuity: ContinuityCoordinator;
  private readonly readSharedBody: (path: string) => Promise<string | null>;
  private readonly writeSharedBody: (path: string, body: string) => Promise<boolean>;
  private readonly unsubscribeNetwork: () => void;
  private readonly storage: BrowserStorageCoordinator;
  private readonly unsubscribeExecution: () => void;
  private readonly unsubscribeFrames: () => void;
  private readonly unsubscribeRemoteFrames: () => void;
  private readonly unsubscribeDiscoveryFrames: () => void;
  private readonly unsubscribeContinuityFrames: () => void;
  private disposed = false;

  private snapshot: BrowserRuntimeSnapshot;
  private readonly listeners = new Set<(snapshot: BrowserRuntimeSnapshot) => void>();
  private identity: BrowserDeviceIdentity | null = null;
  private bootstrappedOwner: string | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private tickInFlight: Promise<void> | null = null;
  private suspended = false;
  private readonly visibilityHandler: (() => void) | null = null;
  private permissions: BrowserPermission[] = [];
  private securityState: BrowserSecurityState | null = null;

  constructor(options: {
    api: BrowserNodeApi;
    store: BrowserIdentityStore;
    capabilities?: BrowserCapabilities;
    now?: () => number;
    runtimeVersion?: string;
    heartbeatIntervalMs?: number;
    renewWindowMs?: number;
    isVisible?: () => boolean;
    executionStore?: BrowserExecutionStore;
    executionPolicy?: BrowserExecutionPolicy;
    workerFactory?: BrowserWorkerFactory;
    securityStore?: BrowserSecurityStore;
    transportFactory?: PeerTransportFactory;
    networkPollIntervalMs?: number;
    networkReconnectBaseDelayMs?: number;
    networkMaxReconnectAttempts?: number;
    networkConnectTimeoutMs?: number;
    networkSchedule?: (fn: () => void, ms: number) => () => void;
    fragmentStore?: BrowserFragmentStore;
    storageKeyStore?: BrowserStorageKeyStore;
    storageLedgerStore?: BrowserStorageLedgerStore;
    storageBackend?: BrowserStorageBackend;
    storageTimeoutMs?: number;
    storageSchedule?: (fn: () => void, ms: number) => () => void;
    remoteResponseGraceMs?: number;
    discoveryStore?: BrowserDiscoveryStore;
    discoverySyncIntervalMs?: number;
    discoveryRequestTimeoutMs?: number;
    discoveryAnnounceTtlMs?: number;
    autoConnectPeers?: boolean;
    autoConnectIntervalMs?: number;
    autoConnectLimit?: number;
    autoConnectFallbackMs?: number;
    continuityTimeoutMs?: number;
    readSharedBody?: (path: string) => Promise<string | null>;
    writeSharedBody?: (path: string, body: string) => Promise<boolean>;
  }) {
    this.api = options.api;
    this.store = options.store;
    this.securityStore = options.securityStore ?? new MemoryBrowserSecurityStore();
    this.capabilities = options.capabilities ?? detectCapabilities();
    this.now = options.now ?? (() => Date.now());
    this.runtimeVersion = options.runtimeVersion ?? BROWSER_RUNTIME_VERSION;
    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? HEARTBEAT_INTERVAL_MS;
    this.renewWindowMs = options.renewWindowMs ?? RENEW_WINDOW_MS;
    this.isVisible =
      options.isVisible ??
      (() => typeof document === "undefined" || document.visibilityState !== "hidden");
    const workerSupported = this.capabilities.webWorker && this.capabilities.webCrypto;
    this.executionPolicy = options.executionPolicy ?? DEFAULT_EXECUTION_POLICY;
    this.executor = new BrowserTaskExecutor({
      store: options.executionStore ?? new MemoryBrowserExecutionStore(),
      createWorker: workerSupported ? (options.workerFactory ?? createBrowserWorker) : null,
      locks: createBrowserExecutionLocks(),
      policy: this.executionPolicy,
      now: this.now,
      onChange: (execution) => {
        if (!this.disposed) this.replaceSnapshot({ execution });
      },
    });
    const transportFactory =
      options.transportFactory ??
      (this.capabilities.webRtc
        ? createWebRtcTransportFactory()
        : createWebRtcTransportFactory({ rtc: null }));
    this.network = new PeerNetwork({
      api: this.api,
      getLocal: () => {
        const identity = this.identity;
        if (!identity?.nodeId || !identity.credential?.token) return null;
        if (identity.serverStatus === "REVOKED" || !identity.optedIn) return null;
        return {
          identity: peerIdentityOf(identity),
          token: identity.credential.token,
        };
      },
      factory: transportFactory,
      now: this.now,
      pollIntervalMs: options.networkPollIntervalMs,
      reconnectBaseDelayMs: options.networkReconnectBaseDelayMs,
      maxReconnectAttempts: options.networkMaxReconnectAttempts,
      connectTimeoutMs: options.networkConnectTimeoutMs,
      schedule: options.networkSchedule,
      autoConnectPeers: options.autoConnectPeers,
      autoConnectIntervalMs: options.autoConnectIntervalMs,
      autoConnectLimit: options.autoConnectLimit,
      autoConnectFallbackMs: options.autoConnectFallbackMs,
    });
    let fragmentStore: BrowserFragmentStore | null = null;
    let storageBackend: BrowserStorageBackend = "unavailable";
    if (options.fragmentStore) {
      fragmentStore = options.fragmentStore;
      storageBackend = options.storageBackend ?? "memory";
    } else if (this.capabilities.opfs && OpfsBrowserFragmentStore.isAvailable()) {
      fragmentStore = new OpfsBrowserFragmentStore();
      storageBackend = "opfs";
    } else if (this.capabilities.indexedDb && typeof indexedDB !== "undefined") {
      fragmentStore = new IndexedDbBrowserFragmentStore();
      storageBackend = "indexeddb";
    }
    const idbAvailable = this.capabilities.indexedDb && typeof indexedDB !== "undefined";
    const storageKeyStore =
      options.storageKeyStore ??
      (idbAvailable ? new IndexedDbBrowserStorageKeyStore() : new MemoryBrowserStorageKeyStore());
    const storageLedgerStore =
      options.storageLedgerStore ??
      (idbAvailable
        ? new IndexedDbBrowserStorageLedgerStore()
        : new MemoryBrowserStorageLedgerStore());
    this.storage = new BrowserStorageCoordinator({
      store: fragmentStore,
      backend: storageBackend,
      keyStore: storageKeyStore,
      ledgerStore: storageLedgerStore,
      getLocal: () => {
        const identity = this.identity;
        if (!identity?.nodeId || !identity.optedIn || identity.serverStatus === "REVOKED") {
          return null;
        }
        return {
          ownerUserId: identity.ownerUserId,
          nodeId: identity.nodeId,
          privateKey: identity.privateKey,
        };
      },
      canOperate: () => this.storageOperational(),
      isStorageEnabled: () => {
        const limits = this.identity?.limits;
        return Boolean(limits?.storageEnabled && limits.storageMb > 0);
      },
      getBytesLimit: () => Math.max(0, this.identity?.limits.storageMb ?? 0) * 1024 * 1024,
      consumePermission: async () => {
        if (!this.identity?.limits.storageEnabled || this.identity.limits.storageMb <= 0) {
          throw new CooperativeNetworkError(
            "STORAGE_CONSENT_REQUIRED",
            "Armazenamento cooperativo desligado ou sem cota.",
          );
        }
        const permission = this.requirePermission("STORAGE_STORE");
        await this.consumePermission({
          permissionId: permission.id,
          scope: "STORAGE_STORE",
          generation: permission.generation,
          useNonce: crypto.randomUUID(),
        });
      },
      getConnectedPeers: () => this.network.getConnectedPeerIds(),
      getPeerJwk: (peerNodeId) => this.network.getConnectedPeerPublicJwk(peerNodeId),
      sendFrame: (peerNodeId, payload) => this.network.send(peerNodeId, "storage", payload),
      now: this.now,
      timeoutMs: options.storageTimeoutMs,
      schedule: options.storageSchedule,
      onChange: (storage) => {
        if (!this.disposed) this.replaceSnapshot({ storage });
      },
    });
    this.remote = new RemoteTaskCoordinator({
      now: this.now,
      policy: this.executionPolicy,
      getLocalIdentity: () => this.remoteLocalIdentity(),
      getPeerPublicJwk: (peerNodeId) => this.network.peerPublicJwk(peerNodeId),
      sendFrame: (peerNodeId, channel, payload) => this.network.send(peerNodeId, channel, payload),
      enqueueIncoming: (envelope) => {
        const identity = this.identity;
        if (!identity) {
          return Promise.reject(
            new CooperativeNetworkError(
              "NOT_REGISTERED",
              "Dispositivo sem registro para executar tarefas remotas.",
            ),
          );
        }
        return this.submitTask(identity.ownerUserId, envelope);
      },
      cancelIncoming: (jobId) => {
        const identity = this.identity;
        if (!identity) {
          return Promise.reject(
            new CooperativeNetworkError(
              "NOT_REGISTERED",
              "Dispositivo sem registro para cancelar tarefa remota.",
            ),
          );
        }
        return this.executor.cancel(identity.ownerUserId, jobId);
      },
      listJobs: () => {
        const identity = this.identity;
        return identity ? this.executor.list(identity.ownerUserId) : [];
      },
      responseGraceMs: options.remoteResponseGraceMs,
      onChange: (remote) => {
        if (!this.disposed) this.replaceSnapshot({ remote });
      },
    });
    this.unsubscribeExecution = this.executor.onJobChange((job) =>
      this.remote.handleLocalJobChange(job),
    );
    this.unsubscribeRemoteFrames = this.network.onFrame((fromNodeId, channel, payload) => {
      this.remote.handleFrame(fromNodeId, channel, payload);
    });
    const discoveryStore =
      options.discoveryStore ??
      (this.capabilities.indexedDb && typeof indexedDB !== "undefined"
        ? new IndexedDbBrowserDiscoveryStore()
        : new MemoryBrowserDiscoveryStore());
    this.discovery = new DiscoveryCoordinator({
      now: this.now,
      syncIntervalMs: options.discoverySyncIntervalMs,
      requestTimeoutMs: options.discoveryRequestTimeoutMs,
      announceTtlMs: options.discoveryAnnounceTtlMs,
      getLocal: () => this.discoveryLocalIdentity(),
      getConnectedPeerIds: () =>
        this.network
          .getSnapshot()
          .peers.filter((peer) => peer.state === "connected")
          .map((peer) => peer.peerNodeId),
      getPeerJwk: (peerNodeId) => this.network.peerPublicJwk(peerNodeId),
      sendFrame: (peerNodeId, payload) => this.network.send(peerNodeId, "discovery", payload),
      store: discoveryStore,
      onChange: (discovery) => {
        if (!this.disposed) this.replaceSnapshot({ discovery });
      },
    });
    this.unsubscribeDiscoveryFrames = this.network.onFrame((fromNodeId, channel, payload) => {
      if (channel === "discovery") void this.discovery.handleFrame(fromNodeId, payload);
    });
    this.readSharedBody = options.readSharedBody ?? readSharedOfflineBody;
    this.writeSharedBody = options.writeSharedBody ?? storeSharedOfflineBody;
    this.continuity = new ContinuityCoordinator({
      now: this.now,
      timeoutMs: options.continuityTimeoutMs,
      getLocal: () => this.continuityLocalIdentity(),
      getConnectedPeerIds: () =>
        this.network
          .getSnapshot()
          .peers.filter((peer) => peer.state === "connected")
          .map((peer) => peer.peerNodeId),
      getPeerJwk: (peerNodeId) => this.network.peerPublicJwk(peerNodeId),
      sendFrame: (peerNodeId, payload) => this.network.send(peerNodeId, "continuity", payload),
      readSharedBody: (path) => this.readSharedBody(path),
      writeSharedBody: (path, body) => this.writeSharedBody(path, body),
      onChange: (continuity) => {
        if (!this.disposed) this.replaceSnapshot({ continuity });
      },
    });
    this.unsubscribeContinuityFrames = this.network.onFrame((fromNodeId, channel, payload) => {
      if (channel === "continuity") void this.continuity.handleFrame(fromNodeId, payload);
    });
    this.snapshot = {
      phase: "initializing",
      ownerUserId: null,
      nodeId: null,
      thumbprint: null,
      displayName: null,
      credentialExpiresAt: null,
      lastHeartbeatAt: null,
      limits: null,
      capabilities: null,
      serverStatus: null,
      errorCode: null,
      security: null,
      execution: this.executor.getSnapshot(),
      network: this.network.getSnapshot(),
      storage: this.storage.getSnapshot(),
      remote: this.remote.getSnapshot(),
      discovery: this.discovery.getSnapshot(),
      continuity: this.continuity.getSnapshot(),
    };
    this.unsubscribeNetwork = this.network.subscribe((network) => {
      if (this.disposed) return;
      this.replaceSnapshot({ network });
      const connected = network.peers
        .filter((peer) => peer.state === "connected")
        .map((peer) => peer.peerNodeId);
      this.discovery.handlePeersChanged(connected);
    });
    this.unsubscribeFrames = this.network.onFrame((fromNodeId, channel, payload) => {
      if (channel === "storage") this.storage.handleFrame(fromNodeId, payload);
    });

    if (typeof document !== "undefined") {
      this.visibilityHandler = () => {
        if (document.visibilityState === "hidden") {
          this.stopLoop();
          this.syncExecution();
          return;
        }
        if (!this.suspended && this.identity?.optedIn && this.snapshot.phase === "active") {
          this.syncExecution();
          this.startLoop();
          void this.tick();
        }
      };
      document.addEventListener("visibilitychange", this.visibilityHandler);
    }
  }

  readonly getSnapshot = (): BrowserRuntimeSnapshot => this.snapshot;

  readonly subscribe = (listener: (snapshot: BrowserRuntimeSnapshot) => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getIdentityForTests(): BrowserDeviceIdentity | null {
    return this.identity;
  }

  isSupported(): boolean {
    return supportsBrowserIdentity(this.capabilities);
  }

  /** Para o loop sem apagar opt-in nem identidade (troca de rota/sessão, aba em segundo plano). */
  suspend(): void {
    this.suspended = true;
    this.stopLoop();
    this.remote.abortPending("NETWORK_INACTIVE");
    this.syncExecution();
  }

  dispose(): void {
    this.disposed = true;
    this.stopLoop();
    this.storage.setActive(false);
    this.network.pause();
    this.unsubscribeNetwork();
    this.unsubscribeFrames();
    this.unsubscribeExecution();
    this.unsubscribeRemoteFrames();
    this.unsubscribeDiscoveryFrames();
    this.unsubscribeContinuityFrames();
    this.remote.dispose();
    this.discovery.dispose();
    this.continuity.dispose();
    if (this.visibilityHandler && typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.visibilityHandler);
    }
    this.executor.dispose();
    this.listeners.clear();
  }

  private executionSupported(): boolean {
    return this.capabilities.webWorker && this.capabilities.webCrypto;
  }

  /** A rede P2P acompanha o ciclo oportunístico: só ativa com opt-in, aba visível e nó ativo. */
  private syncNetwork(): void {
    if (this.disposed) return;
    const identity = this.identity;
    const enabled = Boolean(
      !this.suspended &&
      this.isVisible() &&
      identity?.optedIn &&
      identity.nodeId &&
      identity.serverStatus !== "REVOKED" &&
      this.snapshot.phase === "active" &&
      identity.credential?.token &&
      this.network.getSnapshot().supported,
    );
    if (enabled) {
      this.network.resume();
      this.discovery.resume();
      this.continuity.resume();
    } else {
      this.network.pause();
      this.discovery.pause();
      this.continuity.pause();
      this.remote.abortPending("NETWORK_INACTIVE");
    }
  }

  private syncExecution(): void {
    if (this.disposed) return;
    this.syncNetwork();
    this.syncStorage();
    const identity = this.identity;
    const enabled = Boolean(
      !this.suspended &&
      this.isVisible() &&
      identity?.optedIn &&
      identity.nodeId &&
      identity.serverStatus !== "REVOKED" &&
      this.snapshot.phase === "active" &&
      identity.limits.processingEnabled,
    );
    if (enabled) this.executor.resume();
    else this.executor.pause();
  }

  /** Armazenamento cooperativo só opera com participação ativa, consentimento e aba visível. */
  private syncStorage(): void {
    if (this.disposed) return;
    const enabled = this.storageOperational();
    this.storage.setActive(enabled);
    if (enabled) void this.storage.refresh();
  }

  private storageOperational(): boolean {
    const identity = this.identity;
    return Boolean(
      !this.disposed &&
      !this.suspended &&
      this.isVisible() &&
      identity?.optedIn &&
      identity.nodeId &&
      identity.serverStatus !== "REVOKED" &&
      this.snapshot.phase === "active" &&
      identity.credential?.token &&
      identity.limits.storageEnabled &&
      identity.limits.storageMb > 0,
    );
  }

  /**
   * Carrega a identidade da conta e, se ela já foi ativada por escolha da pessoa (`optedIn`),
   * retoma o heartbeat. Sem opt-in o estado fica `inactive` e nenhuma chamada de rede sai.
   */
  async bootstrap(ownerUserId: string): Promise<BrowserRuntimeSnapshot> {
    this.suspended = false;
    if (!ownerUserId) {
      this.stopLoop();
      this.bootstrappedOwner = null;
      this.identity = null;
      this.remote.reset("NOT_ACTIVE");
      this.discovery.pause();
      this.executor.detach();
      this.replaceSnapshot({
        phase: "inactive",
        ownerUserId: null,
        nodeId: null,
        thumbprint: null,
        displayName: null,
        credentialExpiresAt: null,
        lastHeartbeatAt: null,
        limits: null,
        capabilities: this.capabilities,
        serverStatus: null,
        errorCode: null,
      });
      this.storage.setActive(false);
      await this.storage.refresh();
      return this.snapshot;
    }

    if (!this.isSupported()) {
      this.stopLoop();
      this.bootstrappedOwner = ownerUserId;
      this.identity = null;
      this.discovery.pause();
      this.executor.detach();
      this.replaceSnapshot({
        phase: "unsupported",
        ownerUserId,
        nodeId: null,
        thumbprint: null,
        displayName: null,
        credentialExpiresAt: null,
        lastHeartbeatAt: null,
        limits: null,
        capabilities: this.capabilities,
        serverStatus: null,
        errorCode: null,
      });
      this.storage.setActive(false);
      await this.storage.refresh();
      return this.snapshot;
    }

    if (this.bootstrappedOwner === ownerUserId && this.identity?.ownerUserId === ownerUserId) {
      if (this.snapshot.phase === "active" && this.identity.optedIn) {
        this.syncExecution();
        if (!this.heartbeatTimer) this.startLoop();
        await this.tick();
        this.syncExecution();
      } else {
        this.syncExecution();
      }
      return this.snapshot;
    }

    if (this.bootstrappedOwner !== ownerUserId) {
      this.stopLoop();
      this.storage.setActive(false);
      this.identity = null;
      this.remote.reset("NOT_ACTIVE");
    }

    try {
      const loaded = await this.store.load(ownerUserId);
      this.bootstrappedOwner = ownerUserId;
      this.identity = loaded;
      await this.executor.load(ownerUserId);
      await this.loadSecurityState(ownerUserId);
      await this.discovery.load(ownerUserId);
      if (!loaded) {
        this.replaceSnapshot({
          phase: "inactive",
          ownerUserId,
          nodeId: null,
          thumbprint: null,
          displayName: null,
          credentialExpiresAt: null,
          lastHeartbeatAt: null,
          limits: null,
          capabilities: this.capabilities,
          serverStatus: null,
          errorCode: null,
        });
        this.syncExecution();
        await this.storage.refresh();
        return this.snapshot;
      }
      const phase = this.phaseForIdentity(loaded);
      this.replaceSnapshot({ ...this.snapshotFromIdentity(loaded, phase), errorCode: null });
      if (phase === "active" && loaded.optedIn) {
        this.syncExecution();
        this.startLoop();
        await this.tick();
        this.syncExecution();
        if (this.storageOperational()) {
          await this.storage.sweepExpired(ownerUserId).catch(() => undefined);
        }
      } else {
        this.syncExecution();
      }
      await this.storage.refresh();
      return this.snapshot;
    } catch (error) {
      this.stopLoop();
      this.executor.detach();
      this.storage.setActive(false);
      await this.storage.refresh().catch(() => undefined);
      this.replaceSnapshot({
        phase: "error",
        ownerUserId,
        capabilities: this.capabilities,
        errorCode: errorCode(error) ?? "STORE_UNAVAILABLE",
      });
      return this.snapshot;
    }
  }

  /**
   * Ativa explicitamente a participação neste navegador. Sem registro local, gera a chave,
   * pede desafio, assina e registra. Com registro válido da mesma conta, atualiza os limites e
   * reaproveita (ou renova) a credencial.
   */
  async activate(
    ownerUserId: string,
    input: { displayName?: string; limits: BrowserNodeLimits },
  ): Promise<BrowserRuntimeSnapshot> {
    if (!ownerUserId) {
      throw new CooperativeNetworkError(
        "SESSION_REQUIRED",
        "Entre na sua conta para ativar este dispositivo.",
      );
    }
    const limits = validateLimits(input.limits);
    if (!this.isSupported()) {
      throw new CooperativeNetworkError(
        "UNSUPPORTED",
        "Este navegador não tem WebCrypto e IndexedDB disponíveis para guardar a chave do dispositivo.",
      );
    }
    await this.bootstrap(ownerUserId);
    if (this.snapshot.phase === "error") {
      throw new CooperativeNetworkError(
        "STORE_UNAVAILABLE",
        "Não foi possível ler a identidade local do dispositivo.",
      );
    }
    if (this.snapshot.phase === "revoked" || this.identity?.serverStatus === "REVOKED") {
      throw new CooperativeNetworkError(
        "REVOKED",
        "Este dispositivo foi revogado. Limpe os dados locais para registrar uma chave nova.",
      );
    }

    const previousPhase = this.snapshot.phase === "active" ? "active" : "inactive";
    this.replaceSnapshot({ ...this.snapshot, phase: "activating", errorCode: null });
    try {
      const existing = this.identity?.ownerUserId === ownerUserId ? this.identity : null;
      if (existing?.nodeId) {
        const updated = await this.api.updateLimits(existing.nodeId, limits);
        existing.limits = updated.limits ?? limits;
        existing.displayName = updated.displayName ?? existing.displayName;
        existing.serverStatus = updated.status;
        existing.optedIn = true;
        this.identity = existing;
        await this.ensureCredential();
        await this.store.save(existing);
        this.replaceSnapshot(this.snapshotFromIdentity(existing, "active"));
        this.syncExecution();
        this.startLoop();
        await this.tick();
        this.syncExecution();
        return this.snapshot;
      }

      let keyMaterial: GeneratedDeviceKey;
      if (existing && existing.serverStatus !== "REVOKED") {
        keyMaterial = {
          privateKey: existing.privateKey,
          publicKey: existing.publicKey,
          publicJwk: existing.publicJwk,
          thumbprint: existing.thumbprint,
        };
      } else {
        keyMaterial = await generateDeviceKey();
      }
      const challenge = await this.api.challenge({
        purpose: "REGISTER",
        publicKey: keyMaterial.publicJwk,
      });
      if (challenge.keyThumbprint !== keyMaterial.thumbprint) {
        throw new CooperativeNetworkError(
          "CHALLENGE_MISMATCH",
          "O desafio recebido não corresponde à chave deste dispositivo.",
        );
      }
      const signature = await signChallengePayload(keyMaterial.privateKey, challenge.payload);
      const displayName = (
        input.displayName?.trim() ||
        existing?.displayName ||
        DEFAULT_DISPLAY_NAME
      ).slice(0, 120);
      const registration = await this.api.register({
        displayName,
        publicKey: keyMaterial.publicJwk,
        challengeId: challenge.challengeId,
        signature,
        runtimeVersion: this.runtimeVersion,
        limits,
        capabilities: this.capabilities,
      });
      if (registration.keyThumbprint !== keyMaterial.thumbprint) {
        throw new CooperativeNetworkError(
          "REGISTRATION_INVALID",
          "O registro devolveu uma chave diferente da enviada.",
        );
      }
      const identity: BrowserDeviceIdentity = {
        version: 1,
        ownerUserId,
        privateKey: keyMaterial.privateKey,
        publicKey: keyMaterial.publicKey,
        publicJwk: keyMaterial.publicJwk,
        thumbprint: keyMaterial.thumbprint,
        nodeId: registration.nodeId,
        displayName,
        credential: registration.credential,
        limits: registration.limits ?? limits,
        capabilities: this.capabilities,
        runtimeVersion: this.runtimeVersion,
        optedIn: true,
        serverStatus: registration.status,
        registeredAt: registration.createdAt,
        lastHeartbeatAt: null,
      };
      this.identity = identity;
      await this.store.save(identity);
      this.replaceSnapshot(this.snapshotFromIdentity(identity, "active"));
      this.syncExecution();
      this.startLoop();
      await this.tick();
      this.syncExecution();
      return this.snapshot;
    } catch (error) {
      const code = errorCode(error);
      const phase = code === "BROWSER_NODE_REVOKED" ? "revoked" : previousPhase;
      if (code === "BROWSER_NODE_REVOKED" && this.identity) {
        this.identity.serverStatus = "REVOKED";
        this.identity.optedIn = false;
        this.identity.credential = null;
        await this.store.save(this.identity).catch(() => undefined);
      }
      this.replaceSnapshot({
        ...this.snapshot,
        phase,
        credentialExpiresAt: this.identity?.credential?.expiresAt ?? null,
        serverStatus: this.identity?.serverStatus ?? this.snapshot.serverStatus,
        errorCode: code ?? "ACTIVATE_FAILED",
      });
      throw error instanceof CooperativeNetworkError
        ? error
        : new CooperativeNetworkError(code ?? "ACTIVATE_FAILED", errorMessage(error));
    }
  }

  /**
   * Desliga a participação localmente e retira os consentimentos de processamento e
   * armazenamento (PATCH best-effort). A identidade fica guardada para uma reativação explícita.
   */
  async deactivate(ownerUserId: string): Promise<void> {
    this.stopLoop();
    this.remote.reset("NOT_ACTIVE");
    const identity = this.identity?.ownerUserId === ownerUserId ? this.identity : null;
    if (!identity) {
      this.syncExecution();
      this.replaceSnapshot({
        phase: this.isSupported() ? "inactive" : "unsupported",
        ownerUserId,
        capabilities: this.capabilities,
        errorCode: null,
      });
      return;
    }
    identity.optedIn = false;
    identity.limits = { ...identity.limits, processingEnabled: false, storageEnabled: false };
    this.permissions = [];
    this.securityState = null;
    this.replaceSnapshot({ ...this.snapshot, security: null });
    this.syncExecution();
    await this.store.save(identity);
    this.replaceSnapshot(
      this.snapshotFromIdentity(
        identity,
        identity.serverStatus === "REVOKED" ? "revoked" : "inactive",
      ),
    );
    this.syncExecution();
    if (identity.nodeId && identity.serverStatus !== "REVOKED") {
      try {
        const updated = await this.api.updateLimits(identity.nodeId, {
          processingEnabled: false,
          storageEnabled: false,
        });
        identity.limits = updated.limits ?? identity.limits;
        identity.serverStatus = updated.status;
        await this.store.save(identity);
        if (this.identity === identity) {
          this.replaceSnapshot(this.snapshotFromIdentity(identity, "inactive"));
          this.syncExecution();
        }
      } catch {
        // O desligamento local já vale; o PATCH de consentimentos é reconciliação best-effort.
      }
    }
  }

  /** Ajusta limites e consentimentos do dispositivo já registrado. */
  async updateLimits(ownerUserId: string, limits: BrowserNodeLimits): Promise<BrowserNode> {
    const validated = validateLimits(limits);
    const identity = this.identity?.ownerUserId === ownerUserId ? this.identity : null;
    if (!identity?.nodeId) {
      throw new CooperativeNetworkError(
        "NOT_REGISTERED",
        "Ative este dispositivo antes de ajustar os limites.",
      );
    }
    if (identity.serverStatus === "REVOKED" || this.snapshot.phase === "revoked") {
      throw new CooperativeNetworkError(
        "REVOKED",
        "Dispositivo revogado não aceita novos limites.",
      );
    }
    const updated = await this.api.updateLimits(identity.nodeId, validated);
    identity.limits = updated.limits ?? validated;
    // Security Plane (etapa D): desligar consentimento derruba as permissões do escopo localmente.
    if (!validated.processingEnabled) {
      this.permissions = this.permissions.filter((p) => p.scope !== "TASK_EXECUTE");
    }
    if (!validated.storageEnabled) {
      this.permissions = this.permissions.filter((p) => p.scope !== "STORAGE_STORE");
    }
    identity.displayName = updated.displayName ?? identity.displayName;
    identity.serverStatus = updated.status;
    await this.store.save(identity);
    const phase = this.phaseForIdentity(identity);
    this.replaceSnapshot({ ...this.snapshotFromIdentity(identity, phase), errorCode: null });
    this.syncExecution();
    return updated;
  }

  /** Revoga o dispositivo no Control Plane; se for o local, apaga a chave e a credencial do navegador. */
  async revoke(ownerUserId: string, nodeId: string): Promise<BrowserNode> {
    const revoked = await this.api.revoke(nodeId);
    if (this.identity?.ownerUserId === ownerUserId && this.identity.nodeId === nodeId) {
      this.stopLoop();
      this.remote.reset("REVOKED");
      this.identity = null;
      this.permissions = [];
      this.securityState = null;
      await this.executor.clear(ownerUserId);
      await this.store.clear(ownerUserId);
      await this.securityStore.clear(ownerUserId);
      await this.storage.clearAll();
      await this.discovery.clear(ownerUserId);
      this.replaceSnapshot({
        phase: "inactive",
        ownerUserId,
        nodeId: null,
        thumbprint: null,
        displayName: null,
        credentialExpiresAt: null,
        lastHeartbeatAt: null,
        limits: null,
        capabilities: this.capabilities,
        serverStatus: null,
        errorCode: null,
        security: null,
      });
      this.syncExecution();
    }
    return revoked;
  }

  /** Lista os dispositivos BROWSER da conta dona (rota de sessão do Control Plane). */
  async listDevices(): Promise<BrowserNode[]> {
    return this.api.list();
  }

  /** Carrega o estado de segurança persistido localmente (maior geração por escopo). */
  private async loadSecurityState(ownerUserId: string): Promise<void> {
    try {
      this.securityState = await this.securityStore.load(ownerUserId);
    } catch {
      this.securityState = null;
    }
  }

  private async saveSecurityState(): Promise<void> {
    if (!this.securityState || !this.identity?.ownerUserId) return;
    try {
      await this.securityStore.save(this.securityState);
    } catch {
      // Falha ao persistir estado de segurança não bloqueia a operação local.
    }
  }

  private ensureSecurityState(): BrowserSecurityState {
    if (!this.securityState) {
      this.securityState = {
        lastGenerationByScope: {},
        lastUseNonceByPermission: {},
        updatedAt: new Date(this.now()).toISOString(),
      };
    }
    return this.securityState;
  }

  private generationKey(scope: BrowserPermissionScope): string {
    return `${this.identity?.nodeId ?? ""}|${scope}`;
  }

  /** Lista as permissões do dispositivo (rota pública do dispositivo, credencial bearer). */
  async myPermissions(): Promise<BrowserPermission[]> {
    const identity = this.identity;
    if (!identity?.credential?.token) {
      throw new CooperativeNetworkError(
        "NOT_REGISTERED",
        "Dispositivo sem credencial para listar permissões.",
      );
    }
    this.permissions = await this.api.myPermissions(identity.credential.token);
    return this.permissions;
  }

  /** Concede uma permissão temporária (rota de sessão, exige dono). */
  async grantPermission(
    nodeId: string,
    scope: BrowserPermissionScope,
    ttlSeconds?: number,
  ): Promise<BrowserPermission> {
    const identity = this.identity;
    if (!identity?.nodeId) {
      throw new CooperativeNetworkError(
        "NOT_REGISTERED",
        "Dispositivo não carregado para conceder permissão.",
      );
    }
    const granted = await this.api.grantPermission(nodeId, scope, ttlSeconds);
    this.permissions = this.permissions.map((p) => (p.id === granted.id ? granted : p));
    if (!this.permissions.some((p) => p.id === granted.id)) {
      this.permissions.push(granted);
    }
    const state = this.ensureSecurityState();
    state.lastGenerationByScope[this.generationKey(scope)] = granted.generation;
    state.updatedAt = new Date(this.now()).toISOString();
    await this.saveSecurityState();
    return granted;
  }

  /** Revoga uma permissão do dispositivo (rota de sessão, exige dono). */
  async revokePermission(nodeId: string, permissionId: string): Promise<BrowserPermission> {
    const revoked = await this.api.revokePermission(nodeId, permissionId);
    this.permissions = this.permissions.map((p) => (p.id === revoked.id ? revoked : p));
    return revoked;
  }

  /** Consome um uso único de permissão (rota pública do dispositivo, credencial bearer). */
  async consumePermission(input: {
    permissionId: string;
    scope: BrowserPermissionScope;
    generation: number;
    useNonce: string;
  }): Promise<BrowserConsumedPermission> {
    const identity = this.identity;
    if (!identity?.credential?.token) {
      throw new CooperativeNetworkError(
        "NOT_REGISTERED",
        "Dispositivo sem credencial para consumir permissão.",
      );
    }
    const consumed = await this.api.consumePermission(identity.credential.token, input);
    const state = this.ensureSecurityState();
    state.lastUseNonceByPermission[input.permissionId] = input.useNonce;
    state.updatedAt = new Date(this.now()).toISOString();
    await this.saveSecurityState();
    return consumed;
  }

  /**
   * Retorna a permissão ativa de um escopo, se existir e não estiver expirada/revogada.
   * Usado para gate de execução (TASK_EXECUTE) e armazenamento (STORAGE_STORE).
   */
  private activePermission(scope: BrowserPermissionScope): BrowserPermission | null {
    const now = this.now();
    for (const p of this.permissions) {
      if (p.scope !== scope) continue;
      if (p.status !== "ACTIVE") continue;
      if (p.expiresAt && Date.parse(p.expiresAt) <= now) continue;
      return p;
    }
    return null;
  }

  /** Exige permissão ativa para o escopo antes de executar ou armazenar. */
  private requirePermission(scope: BrowserPermissionScope): BrowserPermission {
    const permission = this.activePermission(scope);
    if (!permission) {
      throw new CooperativeNetworkError(
        "BROWSER_PERMISSION_REQUIRED",
        `Permissão temporária ativa exigida para ${scope}; peça ao dono da conta conceder.`,
      );
    }
    return permission;
  }

  /** Apaga a identidade local (ex.: depois de revogação descoberta no servidor) sem chamar a API. */
  async discardLocal(ownerUserId: string): Promise<void> {
    this.stopLoop();
    this.remote.reset("NOT_ACTIVE");
    if (this.identity?.ownerUserId === ownerUserId) {
      this.identity = null;
    }
    this.permissions = [];
    this.securityState = null;
    await this.executor.clear(ownerUserId);
    await this.store.clear(ownerUserId);
    await this.securityStore.clear(ownerUserId);
    await this.storage.clearAll();
    await this.discovery.clear(ownerUserId);
    this.replaceSnapshot({
      phase: this.isSupported() ? "inactive" : "unsupported",
      ownerUserId,
      nodeId: null,
      thumbprint: null,
      displayName: null,
      credentialExpiresAt: null,
      lastHeartbeatAt: null,
      limits: null,
      capabilities: this.capabilities,
      serverStatus: null,
      errorCode: null,
      security: null,
    });
    this.syncExecution();
  }

  /**
   * Enfileira uma tarefa local tipada (Etapa C). Exige dispositivo ativo, opt-in explícito,
   * processamento permitido por consentimento e Web Worker + WebCrypto disponíveis; o pedido é
   * validado contra a allowlist e os tetos locais antes de qualquer execução.
   */
  async submitTask(ownerUserId: string, input: BrowserTaskEnvelope): Promise<BrowserExecutionJob> {
    const identity = this.identity;
    if (!identity || identity.ownerUserId !== ownerUserId) {
      throw new CooperativeNetworkError(
        "NOT_REGISTERED",
        "Ative este dispositivo antes de enviar tarefas locais.",
      );
    }
    if (this.snapshot.phase === "revoked" || identity.serverStatus === "REVOKED") {
      throw new CooperativeNetworkError(
        "REVOKED",
        "Dispositivo revogado não aceita novas tarefas.",
      );
    }
    if (this.snapshot.phase !== "active" || !identity.optedIn || !identity.nodeId) {
      throw new CooperativeNetworkError(
        "NOT_ACTIVE",
        "A participação deste navegador precisa estar ativa para executar tarefas.",
      );
    }
    if (!identity.limits.processingEnabled) {
      throw new CooperativeNetworkError(
        "PROCESSING_DISABLED",
        "Permita processamento neste dispositivo antes de enviar tarefas.",
      );
    }
    // Security Plane (etapa D): exige permissão TASK_EXECUTE ativa e consome um uso único
    // antes de enfileirar qualquer execução. Nunca executa sem permissão válida e corrente.
    const permission = this.requirePermission("TASK_EXECUTE");
    await this.consumePermission({
      permissionId: permission.id,
      scope: "TASK_EXECUTE",
      generation: permission.generation,
      useNonce: crypto.randomUUID(),
    });
    if (!this.executionSupported()) {
      throw new CooperativeNetworkError(
        "WORKER_UNSUPPORTED",
        "Este navegador não oferece Web Worker com WebCrypto para execução isolada.",
      );
    }
    this.syncExecution();
    return this.executor.enqueue(ownerUserId, input);
  }

  /** Lista os jobs locais da conta (metadados e resultado; nada de chave). */
  listTasks(ownerUserId: string): BrowserExecutionJob[] {
    return this.executor.list(ownerUserId);
  }

  getTask(ownerUserId: string, jobId: string): BrowserExecutionJob | null {
    return this.executor.get(ownerUserId, jobId);
  }

  /** Armazena um fragmento cifrado localmente e replica para pares conectados (etapa H). */
  async storeFragment(
    ownerUserId: string,
    input: BrowserStoragePutInput,
  ): Promise<BrowserStorageStoreResult> {
    this.requireStorageReady(ownerUserId);
    return this.storage.storeFragment(ownerUserId, input);
  }

  /** Recupera e decifra um fragmento; tenta réplicas em pares se o local faltar/corromper. */
  async getFragment(ownerUserId: string, fragmentId: string): Promise<Uint8Array> {
    this.requireStorageReady(ownerUserId);
    return this.storage.getFragment(ownerUserId, fragmentId);
  }

  /** Libera um fragmento local e pede aos pares que confirmaram réplica que o apaguem. */
  async releaseFragment(ownerUserId: string, fragmentId: string): Promise<void> {
    this.requireStorageReady(ownerUserId);
    return this.storage.releaseFragment(ownerUserId, fragmentId);
  }

  /** Lista os manifestos dos fragmentos próprios guardados localmente (sem expirados). */
  async listFragments(ownerUserId: string): Promise<BrowserStorageManifest[]> {
    this.requireStorageReady(ownerUserId);
    return this.storage.listFragments(ownerUserId);
  }

  /** Remove fragmentos expirados localmente e nos pares conectados que tinham réplica. */
  async sweepExpiredFragments(ownerUserId: string): Promise<number> {
    this.requireStorageReady(ownerUserId);
    return this.storage.sweepExpired(ownerUserId);
  }

  /** Reconcilia o inventário de fragmentos próprios com um par conectado (determinístico). */
  async reconcileStorage(
    ownerUserId: string,
    peerNodeId: string,
  ): Promise<BrowserStorageReconcileReport> {
    this.requireStorageReady(ownerUserId);
    return this.storage.reconcileWithPeer(ownerUserId, peerNodeId);
  }

  private requireStorageReady(ownerUserId: string): void {
    const identity = this.identity;
    if (!identity || identity.ownerUserId !== ownerUserId) {
      throw new CooperativeNetworkError(
        "NOT_REGISTERED",
        "Ative este dispositivo antes de usar o armazenamento cooperativo.",
      );
    }
    if (this.snapshot.phase === "revoked" || identity.serverStatus === "REVOKED") {
      throw new CooperativeNetworkError(
        "REVOKED",
        "Dispositivo revogado não participa do armazenamento cooperativo.",
      );
    }
    if (this.snapshot.phase !== "active" || !identity.optedIn || !identity.nodeId) {
      throw new CooperativeNetworkError(
        "NOT_ACTIVE",
        "A participação deste navegador precisa estar ativa para armazenar fragmentos.",
      );
    }
    if (this.suspended || !this.isVisible()) {
      throw new CooperativeNetworkError(
        "STORAGE_INACTIVE",
        "O armazenamento cooperativo só opera com a aba visível e o runtime ativo.",
      );
    }
    if (!identity.limits.storageEnabled || identity.limits.storageMb <= 0) {
      throw new CooperativeNetworkError(
        "STORAGE_CONSENT_REQUIRED",
        "Ative o armazenamento cooperativo e defina uma cota neste dispositivo.",
      );
    }
  }

  /** Descobre pares BROWSER autorizados no Control Plane (credencial bearer curta). */
  async discoverPeers(): Promise<BrowserPeer[]> {
    this.requireNetworkReady();
    const peers = await this.network.discoverPeers();
    await this.discovery.rememberTrustedPeers(
      peers.map((peer) => ({
        nodeId: peer.nodeId,
        publicKey: peer.publicKey,
        keyThumbprint: peer.keyThumbprint,
      })),
    );
    return peers;
  }

  /** Anúncios válidos do log replicado (etapa I), sem depender do diretório a cada leitura. */
  listDiscoveredPeers(): BrowserDiscoveredPeer[] {
    return this.discovery.listPeers();
  }

  /** Sincroniza o log replicado com um par conectado; resolve quando a resposta chega. */
  async syncDiscoveryWithPeer(peerNodeId: string): Promise<void> {
    this.requireNetworkReady();
    await this.discovery.syncWithPeer(peerNodeId);
  }

  /**
   * Leitura pública para continuidade: usa a cópia compartilhada do cache offline e, se faltar,
   * pergunta aos pares conectados e regrava no cache. Devolve o corpo JSON ou null.
   */
  async readPeerCachedBody(path: string): Promise<string | null> {
    if (!isPeerShareablePath(path)) return null;
    const cached = await this.readSharedBody(path).catch(() => null);
    if (cached) return cached;
    if (this.disposed || this.suspended || !this.isVisible()) return null;
    if (!this.continuity.isActive()) return null;
    return this.continuity.fetchSharedFromPeers(path);
  }

  /**
   * Abre uma sessão P2P autenticada com um par autorizado (WebRTC Data Channel + handshake mútuo).
   * Resolve no fim do handshake; a conexão fica ativa até desconexão, suspensão ou revogação.
   */
  async connectPeer(peerNodeId: string): Promise<void> {
    this.requireNetworkReady();
    return this.network.connect(peerNodeId);
  }

  disconnectPeer(peerNodeId: string): void {
    this.network.disconnect(peerNodeId);
  }

  /** Envia um quadro de aplicação no canal lógico multiplexado; false se o par não está conectado. */
  sendPeerFrame(peerNodeId: string, channel: PeerChannel, payload: string): boolean {
    return this.network.send(peerNodeId, channel, payload);
  }

  /** Escuta quadros de aplicação já autenticados e multiplexados de pares conectados. */
  onPeerFrame(
    listener: (fromNodeId: string, channel: PeerChannel, payload: string) => void,
  ): () => void {
    return this.network.onFrame(listener);
  }

  /**
   * Envia uma tarefa tipada para processamento cooperativo em outro navegador conectado (etapa G).
   * Exige participação ativa, aba visível, consentimento de processamento e sessão P2P conectada;
   * o resultado só é aceito com assinatura do par e validação independente do digest local.
   */
  async submitRemoteTask(
    peerNodeId: string,
    input: BrowserRemoteTaskInput,
  ): Promise<BrowserRemoteTaskResult> {
    this.requireNetworkReady();
    const identity = this.identity;
    if (!identity?.limits.processingEnabled) {
      throw new CooperativeNetworkError(
        "PROCESSING_DISABLED",
        "Permita processamento neste dispositivo antes de enviar tarefas cooperativas.",
      );
    }
    return this.remote.submit(peerNodeId, input);
  }

  /** Envia cancelamento assinado de uma tarefa remota pendente; o worker do par é encerrado. */
  cancelRemoteTask(taskId: string): boolean {
    if (
      this.disposed ||
      this.suspended ||
      !this.isVisible() ||
      this.snapshot.phase !== "active" ||
      !this.identity?.optedIn
    ) {
      return false;
    }
    return this.remote.cancel(taskId);
  }

  /** Identidade local para assinar pedidos/respostas de continuidade com a aba ativa e visível. */
  private continuityLocalIdentity(): { nodeId: string; privateKey: CryptoKey } | null {
    const local = this.discoveryLocalIdentity();
    return local ? { nodeId: local.identity.nodeId, privateKey: local.identity.privateKey } : null;
  }

  /** Identidade local para assinar anúncios de descoberta enquanto a aba está ativa e visível. */
  private discoveryLocalIdentity(): {
    identity: PeerIdentity;
    displayName: string;
    runtimeVersion: string;
    capabilities: BrowserCapabilities;
  } | null {
    if (this.disposed || this.suspended || !this.isVisible()) return null;
    const identity = this.identity;
    if (
      !identity?.nodeId ||
      !identity.optedIn ||
      identity.serverStatus === "REVOKED" ||
      this.snapshot.phase !== "active"
    ) {
      return null;
    }
    return {
      identity: peerIdentityOf(identity),
      displayName: identity.displayName ?? DEFAULT_DISPLAY_NAME,
      runtimeVersion: identity.runtimeVersion || this.runtimeVersion,
      capabilities: identity.capabilities ?? this.capabilities,
    };
  }

  /** Identidade local para assinar tarefas/resultados remotos enquanto a aba está ativa e visível. */
  private remoteLocalIdentity(): PeerIdentity | null {
    if (this.disposed || this.suspended || !this.isVisible()) return null;
    const identity = this.identity;
    if (
      !identity?.nodeId ||
      !identity.optedIn ||
      identity.serverStatus === "REVOKED" ||
      this.snapshot.phase !== "active"
    ) {
      return null;
    }
    return peerIdentityOf(identity);
  }

  private requireNetworkReady(): void {
    const identity = this.identity;
    if (!identity?.nodeId || !identity.credential?.token) {
      throw new CooperativeNetworkError(
        "NOT_REGISTERED",
        "Ative este dispositivo antes de usar a rede P2P.",
      );
    }
    if (this.snapshot.phase === "revoked" || identity.serverStatus === "REVOKED") {
      throw new CooperativeNetworkError(
        "REVOKED",
        "Dispositivo revogado não participa da rede P2P.",
      );
    }
    if (this.snapshot.phase !== "active" || !identity.optedIn) {
      throw new CooperativeNetworkError(
        "NOT_ACTIVE",
        "A participação deste navegador precisa estar ativa para a rede P2P.",
      );
    }
    if (this.suspended || !this.isVisible()) {
      throw new CooperativeNetworkError(
        "NETWORK_INACTIVE",
        "A rede P2P só opera com a aba visível e a participação ativa.",
      );
    }
    if (!this.network.getSnapshot().supported) {
      throw new CooperativeNetworkError(
        "WEBRTC_UNSUPPORTED",
        "Este navegador não oferece RTCPeerConnection para conexões P2P.",
      );
    }
  }

  /** Cancela uma tarefa local; se estiver executando, encerra o worker na hora. */
  async cancelTask(ownerUserId: string, jobId: string): Promise<BrowserExecutionJob> {
    const identity = this.identity;
    if (!identity || identity.ownerUserId !== ownerUserId) {
      throw new CooperativeNetworkError(
        "NOT_REGISTERED",
        "Nenhuma tarefa local desta conta está carregada.",
      );
    }
    return this.executor.cancel(ownerUserId, jobId);
  }

  /** Um passo de heartbeat; renova a credencial quando perto de expirar ou quando o 401 pede. */
  async tick(): Promise<void> {
    if (this.tickInFlight) return this.tickInFlight;
    this.tickInFlight = this.runTick().finally(() => {
      this.tickInFlight = null;
    });
    return this.tickInFlight;
  }

  private async runTick(): Promise<void> {
    const identity = this.identity;
    if (
      !identity?.optedIn ||
      !identity.nodeId ||
      this.suspended ||
      identity.serverStatus === "REVOKED" ||
      !this.isVisible()
    ) {
      this.syncExecution();
      return;
    }
    this.syncExecution();
    try {
      if (this.credentialNeedsRenewal(identity.credential)) {
        await this.renewCredential();
      }
      let heartbeat: BrowserHeartbeat;
      try {
        heartbeat = await this.api.heartbeat(identity.credential!.token, this.runtimeVersion);
      } catch (firstFailure) {
        if (errorStatus(firstFailure) === 401) {
          await this.renewCredential();
          heartbeat = await this.api.heartbeat(identity.credential!.token, this.runtimeVersion);
        } else {
          throw firstFailure;
        }
      }
      identity.serverStatus = heartbeat.status;
      identity.limits = heartbeat.limits;
      identity.lastHeartbeatAt =
        heartbeat.lastSeenAt ?? heartbeat.serverTime ?? new Date(this.now()).toISOString();
      if (heartbeat.status === "REVOKED") {
        await this.handleRevoked();
        return;
      }
      await this.store.save(identity);
      this.replaceSnapshot({ ...this.snapshotFromIdentity(identity, "active"), errorCode: null });
      this.syncExecution();
    } catch (error) {
      const code = errorCode(error);
      if (code === "BROWSER_NODE_REVOKED") {
        await this.handleRevoked();
        return;
      }
      this.replaceSnapshot({ errorCode: code ?? "HEARTBEAT_FAILED" });
      this.syncExecution();
    }
  }

  private async ensureCredential(): Promise<void> {
    const identity = this.identity;
    if (!identity?.nodeId) {
      throw new CooperativeNetworkError(
        "NOT_REGISTERED",
        "Dispositivo sem registro para renovar credencial.",
      );
    }
    if (!this.credentialNeedsRenewal(identity.credential)) return;
    await this.renewCredential();
  }

  private credentialNeedsRenewal(credential: BrowserCredential | null): boolean {
    if (!credential) return true;
    const expiresAt = Date.parse(credential.expiresAt);
    if (!Number.isFinite(expiresAt)) return true;
    return expiresAt <= this.now() + this.renewWindowMs;
  }

  private async renewCredential(): Promise<void> {
    const identity = this.identity;
    if (!identity?.nodeId) {
      throw new CooperativeNetworkError(
        "NOT_REGISTERED",
        "Dispositivo sem registro para renovar credencial.",
      );
    }
    const challenge = await this.api.challenge({
      purpose: "RENEW",
      publicKey: identity.publicJwk,
      nodeId: identity.nodeId,
    });
    if (challenge.keyThumbprint !== identity.thumbprint) {
      throw new CooperativeNetworkError(
        "CHALLENGE_MISMATCH",
        "O desafio de renovação não corresponde à chave deste dispositivo.",
      );
    }
    const signature = await signChallengePayload(identity.privateKey, challenge.payload);
    const credential = await this.api.renew({
      nodeId: identity.nodeId,
      publicKey: identity.publicJwk,
      challengeId: challenge.challengeId,
      signature,
    });
    identity.credential = credential;
    identity.optedIn = true;
    await this.store.save(identity);
    this.replaceSnapshot({ credentialExpiresAt: credential.expiresAt });
  }

  private async handleRevoked(): Promise<void> {
    this.stopLoop();
    this.remote.reset("BROWSER_NODE_REVOKED");
    const identity = this.identity;
    if (!identity) {
      this.syncExecution();
      this.replaceSnapshot({ phase: "revoked", errorCode: "BROWSER_NODE_REVOKED" });
      return;
    }
    identity.optedIn = false;
    identity.credential = null;
    identity.serverStatus = "REVOKED";
    this.permissions = [];
    this.securityState = null;
    this.syncExecution();
    await this.executor.clear(identity.ownerUserId);
    await this.storage.clearAll();
    await this.discovery.clear(identity.ownerUserId);
    await this.store.save(identity).catch(() => undefined);
    this.replaceSnapshot({
      ...this.snapshotFromIdentity(identity, "revoked"),
      errorCode: "BROWSER_NODE_REVOKED",
      security: null,
    });
    this.syncExecution();
  }

  private startLoop(): void {
    this.stopLoop();
    if (this.suspended || !this.identity?.optedIn || this.snapshot.phase !== "active") return;
    this.heartbeatTimer = setInterval(() => {
      void this.tick();
    }, this.heartbeatIntervalMs);
  }

  private stopLoop(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private phaseForIdentity(identity: BrowserDeviceIdentity): BrowserRuntimeSnapshot["phase"] {
    if (identity.serverStatus === "REVOKED") return "revoked";
    if (identity.optedIn && identity.nodeId) return "active";
    return "inactive";
  }

  private snapshotFromIdentity(
    identity: BrowserDeviceIdentity,
    phase: BrowserRuntimeSnapshot["phase"],
  ): Omit<
    BrowserRuntimeSnapshot,
    "execution" | "network" | "storage" | "remote" | "discovery" | "continuity"
  > {
    return {
      phase,
      ownerUserId: identity.ownerUserId,
      nodeId: identity.nodeId,
      thumbprint: identity.thumbprint,
      displayName: identity.displayName,
      credentialExpiresAt: identity.credential?.expiresAt ?? null,
      lastHeartbeatAt: identity.lastHeartbeatAt,
      limits: identity.limits,
      capabilities: identity.capabilities,
      serverStatus: identity.serverStatus,
      errorCode: null,
      security: this.securityState
        ? {
            permissions: this.permissions,
            lastGenerationByScope: this.securityState.lastGenerationByScope,
          }
        : null,
    };
  }

  private replaceSnapshot(next: Partial<BrowserRuntimeSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...next };
    for (const listener of this.listeners) listener(this.snapshot);
  }
}
