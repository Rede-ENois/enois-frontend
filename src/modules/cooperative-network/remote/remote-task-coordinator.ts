import type { BrowserExecutionJob } from "@/types/application/cooperative-network/browser-execution-job";
import type { BrowserExecutionPolicy } from "@/types/application/cooperative-network/browser-execution-policy";
import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { BrowserRemoteSnapshot } from "@/types/application/cooperative-network/browser-remote-snapshot";
import type { BrowserRemoteTaskInput } from "@/types/application/cooperative-network/browser-remote-task-input";
import type { BrowserRemoteTaskResult } from "@/types/application/cooperative-network/browser-remote-task-result";
import type { BrowserRemoteTaskStatus } from "@/types/application/cooperative-network/browser-remote-task-status";
import type { BrowserTaskEnvelope } from "@/types/application/cooperative-network/browser-task-envelope";
import type { BrowserTaskKind } from "@/types/application/cooperative-network/browser-task-kind";
import type { BrowserTaskResult } from "@/types/application/cooperative-network/browser-task-result";
import type { PeerChannel } from "@/types/application/cooperative-network/peer-channel";
import type { PeerIdentity } from "@/types/application/cooperative-network/peer-identity";

import { sha256Base64Url } from "../execution/sha256";
import { decodeTaskPayload, validateTaskEnvelope } from "../execution/task-contract";
import { CooperativeNetworkError } from "../runtime/cooperative-error";
import {
  REMOTE_CANCEL_TTL_MS,
  REMOTE_MAX_LIFETIME_MS,
  REMOTE_RESULT_TTL_MS,
  createRemoteCancelMessage,
  createRemoteResultMessage,
  createRemoteTaskMessage,
  isValidRemoteTaskId,
  parseRemoteEnvelope,
  verifyRemoteCancelMessage,
  verifyRemoteResultMessage,
  verifyRemoteTaskMessage,
} from "./remote-protocol";
import { validateRemoteSuccessResult } from "./remote-result-check";

const DEFAULT_RESPONSE_GRACE_MS = 5_000;
const COMPLETED_CACHE_TTL_MS = 5 * 60_000;
const MAX_COMPLETED_CACHE = 128;
const ERROR_CODE_PATTERN = /^[A-Z][A-Z0-9_]{1,63}$/;

function errorCodeOf(error: unknown, fallback: string): string {
  if (error instanceof CooperativeNetworkError && ERROR_CODE_PATTERN.test(error.code)) {
    return error.code;
  }
  return fallback;
}

function isTerminalStatus(status: BrowserExecutionJob["status"]): boolean {
  return (
    status === "SUCCEEDED" ||
    status === "FAILED" ||
    status === "TIMED_OUT" ||
    status === "CANCELLED"
  );
}

function jobOutcome(job: BrowserExecutionJob): {
  status: BrowserRemoteTaskStatus;
  result: BrowserTaskResult | null;
  errorCode: string | null;
} {
  if (job.status === "SUCCEEDED" && job.result) {
    return { status: "SUCCEEDED", result: job.result, errorCode: null };
  }
  if (job.status === "TIMED_OUT") {
    return {
      status: "TIMED_OUT",
      result: null,
      errorCode:
        job.errorCode && ERROR_CODE_PATTERN.test(job.errorCode) ? job.errorCode : "TASK_TIMEOUT",
    };
  }
  if (job.status === "CANCELLED") {
    return {
      status: "CANCELLED",
      result: null,
      errorCode:
        job.errorCode && ERROR_CODE_PATTERN.test(job.errorCode) ? job.errorCode : "TASK_CANCELLED",
    };
  }
  return {
    status: "FAILED",
    result: null,
    errorCode:
      job.errorCode && ERROR_CODE_PATTERN.test(job.errorCode) ? job.errorCode : "TASK_FAILED",
  };
}

function remoteJobKey(fromNodeId: string, idempotencyKey: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${fromNodeId}\n${idempotencyKey}`);
  return sha256Base64Url(bytes).then((digest) => `remote:${digest}`);
}

function newRemoteTaskId(): string {
  const cryptoObject = globalThis.crypto;
  if (!cryptoObject || typeof cryptoObject.randomUUID !== "function") {
    throw new CooperativeNetworkError(
      "CRYPTO_UNAVAILABLE",
      "WebCrypto indisponível para gerar o identificador da tarefa remota.",
    );
  }
  return `rt_${cryptoObject.randomUUID()}`;
}

/**
 * Coordenador de processamento cooperativo remoto (etapa G).
 *
 * <p>Transporta envelopes assinados no canal lógico `execution` da etapa F. Todo pedido, resultado
 * e cancelamento é verificado contra a chave pública do par vinda do diretório (nunca do próprio
 * quadro). O solicitante recalcula o digest do payload localmente; o executor só recebe o contrato
 * fechado de `SHA256_DIGEST` e roda em Web Worker. Duplicatas são respondidas pelo cache ou pelo
 * job persistido com chave derivada determinística, sem reexecutar nem consumir nova permissão.</p>
 */
export class RemoteTaskCoordinator {
  private readonly options: {
    now: () => number;
    policy: BrowserExecutionPolicy;
    getLocalIdentity: () => PeerIdentity | null;
    getPeerPublicJwk: (peerNodeId: string) => BrowserPublicJwk | null;
    sendFrame: (peerNodeId: string, channel: PeerChannel, payload: string) => boolean;
    enqueueIncoming: (envelope: BrowserTaskEnvelope) => Promise<BrowserExecutionJob>;
    cancelIncoming: (jobId: string) => Promise<unknown>;
    listJobs: () => BrowserExecutionJob[];
    responseGraceMs: number;
    onChange?: (snapshot: BrowserRemoteSnapshot) => void;
  };
  private readonly pending = new Map<
    string,
    {
      peerNodeId: string;
      attempt: number;
      kind: BrowserTaskKind;
      expectedDigestBase64Url: string;
      expectedByteLength: number;
      timer: ReturnType<typeof setTimeout>;
      resolve: (result: BrowserRemoteTaskResult) => void;
      reject: (error: CooperativeNetworkError) => void;
    }
  >();
  private readonly inflight = new Map<
    string,
    {
      fromNodeId: string;
      fingerprint: string;
      waiters: Array<{ taskId: string; attempt: number }>;
      jobId: string | null;
      cancelRequested: boolean;
    }
  >();
  private readonly reserved = new Set<string>();
  private readonly jobKeys = new Map<string, string>();
  private readonly taskKeys = new Map<string, string>();
  private readonly completed = new Map<
    string,
    {
      fromNodeId: string;
      fingerprint: string;
      status: BrowserRemoteTaskStatus;
      result: BrowserTaskResult | null;
      errorCode: string | null;
      completedAt: number;
    }
  >();
  private snapshot: BrowserRemoteSnapshot = {
    sent: 0,
    succeeded: 0,
    failed: 0,
    received: 0,
    completed: 0,
    duplicates: 0,
    lastErrorCode: null,
  };
  private epoch = 0;
  private disposed = false;

  constructor(options: {
    now: () => number;
    policy: BrowserExecutionPolicy;
    getLocalIdentity: () => PeerIdentity | null;
    getPeerPublicJwk: (peerNodeId: string) => BrowserPublicJwk | null;
    sendFrame: (peerNodeId: string, channel: PeerChannel, payload: string) => boolean;
    enqueueIncoming: (envelope: BrowserTaskEnvelope) => Promise<BrowserExecutionJob>;
    cancelIncoming: (jobId: string) => Promise<unknown>;
    listJobs: () => BrowserExecutionJob[];
    responseGraceMs?: number;
    onChange?: (snapshot: BrowserRemoteSnapshot) => void;
  }) {
    this.options = {
      ...options,
      responseGraceMs: Math.max(1, options.responseGraceMs ?? DEFAULT_RESPONSE_GRACE_MS),
    };
  }

  getSnapshot(): BrowserRemoteSnapshot {
    return this.snapshot;
  }

  /** Recebe um quadro já autenticado pela sessão P2P; só o canal `execution` interessa aqui. */
  handleFrame(fromNodeId: string, channel: PeerChannel, payload: string): void {
    if (this.disposed || channel !== "execution") return;
    const peerJwk = this.options.getPeerPublicJwk(fromNodeId);
    void this.processFrame(fromNodeId, peerJwk, payload).catch((error) => {
      this.fail(errorCodeOf(error, "REMOTE_TASK_FAILED"));
    });
  }

  /** Observa o término de um job local para responder ao par que pediu a tarefa remota. */
  handleLocalJobChange(job: BrowserExecutionJob): void {
    if (this.disposed) return;
    const key = this.jobKeys.get(job.jobId);
    if (!key) return;
    const entry = this.inflight.get(key);
    if (!entry || entry.jobId !== job.jobId) {
      this.jobKeys.delete(job.jobId);
      return;
    }
    if (!isTerminalStatus(job.status)) return;
    void this.finalizeIncoming(key, entry, job).catch((error) => {
      this.fail(errorCodeOf(error, "REMOTE_RESULT_FAILED"));
    });
  }

  /** Envia uma tarefa tipada para um par conectado e espera o resultado assinado e validado. */
  async submit(
    peerNodeId: string,
    input: BrowserRemoteTaskInput,
  ): Promise<BrowserRemoteTaskResult> {
    if (this.disposed) {
      throw new CooperativeNetworkError("RUNTIME_DISPOSED", "Runtime cooperativo encerrado.");
    }
    const local = this.options.getLocalIdentity();
    if (!local) {
      throw new CooperativeNetworkError(
        "NOT_ACTIVE",
        "A participação deste navegador precisa estar ativa para tarefas remotas.",
      );
    }
    if (!peerNodeId || peerNodeId === local.nodeId) {
      throw new CooperativeNetworkError(
        "PEER_SELF",
        "Não há tarefa cooperativa remota consigo mesmo.",
      );
    }
    if (!this.options.getPeerPublicJwk(peerNodeId)) {
      throw new CooperativeNetworkError(
        "PEER_NOT_CONNECTED",
        "Sem sessão P2P conectada com o par para enviar a tarefa.",
      );
    }
    if (!input || typeof input !== "object") {
      throw new CooperativeNetworkError("TASK_PAYLOAD_INVALID", "Pedido remoto inválido.");
    }
    const taskId = input.taskId ?? newRemoteTaskId();
    if (!isValidRemoteTaskId(taskId)) {
      throw new CooperativeNetworkError("REMOTE_MESSAGE_INVALID", "taskId remoto inválido.");
    }
    if (this.pending.has(taskId) || this.reserved.has(taskId)) {
      throw new CooperativeNetworkError(
        "REMOTE_TASK_DUPLICATE",
        "Já existe uma tarefa remota pendente com este taskId.",
      );
    }
    this.reserved.add(taskId);
    const epoch = this.epoch;
    let normalized;
    let decoded;
    let expectedDigestBase64Url: string;
    let issuedAt: number;
    let expiresAt: number;
    let message: string;
    try {
      normalized = validateTaskEnvelope(
        {
          idempotencyKey: input.idempotencyKey,
          task: input.task,
          timeoutMs: input.timeoutMs,
          cpuMs: input.cpuMs,
        },
        this.options.policy,
      );
      decoded = decodeTaskPayload(normalized.payload);
      expectedDigestBase64Url = await sha256Base64Url(decoded.bytes);
      issuedAt = this.options.now();
      expiresAt =
        issuedAt + Math.min(REMOTE_MAX_LIFETIME_MS, Math.max(10_000, normalized.timeoutMs + 5_000));
      message = await createRemoteTaskMessage({
        privateKey: local.privateKey,
        taskId,
        idempotencyKey: normalized.idempotencyKey,
        fromNodeId: local.nodeId,
        toNodeId: peerNodeId,
        attempt: 1,
        issuedAt,
        expiresAt,
        kind: normalized.kind,
        dataBase64Url: normalized.payload.dataBase64Url,
        timeoutMs: normalized.timeoutMs,
        cpuMs: normalized.cpuMs,
      });
    } catch (error) {
      this.reserved.delete(taskId);
      throw error;
    }
    if (this.disposed) {
      this.reserved.delete(taskId);
      throw new CooperativeNetworkError("RUNTIME_DISPOSED", "Runtime cooperativo encerrado.");
    }
    if (epoch !== this.epoch) {
      this.reserved.delete(taskId);
      throw new CooperativeNetworkError("NETWORK_INACTIVE", "Rede cooperativa suspensa.");
    }
    return new Promise<BrowserRemoteTaskResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        const current = this.pending.get(taskId);
        if (!current) return;
        this.pending.delete(taskId);
        this.reserved.delete(taskId);
        this.record({
          failed: this.snapshot.failed + 1,
          lastErrorCode: "REMOTE_TASK_TIMEOUT",
        });
        reject(
          new CooperativeNetworkError(
            "REMOTE_TASK_TIMEOUT",
            "O par não respondeu à tarefa remota dentro do prazo.",
          ),
        );
        void this.sendCancel(peerNodeId, taskId).catch(() => undefined);
      }, normalized.timeoutMs + this.options.responseGraceMs);
      this.pending.set(taskId, {
        peerNodeId,
        attempt: 1,
        kind: normalized.kind,
        expectedDigestBase64Url,
        expectedByteLength: decoded.payloadBytes,
        timer,
        resolve,
        reject,
      });
      let sent: boolean;
      try {
        sent = this.options.sendFrame(peerNodeId, "execution", message);
      } catch {
        sent = false;
      }
      if (!sent) {
        clearTimeout(timer);
        this.pending.delete(taskId);
        this.reserved.delete(taskId);
        reject(
          new CooperativeNetworkError(
            "PEER_NOT_CONNECTED",
            "O par P2P não está conectado para receber a tarefa.",
          ),
        );
        return;
      }
      this.record({ sent: this.snapshot.sent + 1 });
    });
  }

  /** Pede ao par o cancelamento de uma tarefa remota ainda pendente (o worker local é encerrado). */
  cancel(taskId: string): boolean {
    if (this.disposed) return false;
    const current = this.pending.get(taskId);
    if (!current) return false;
    if (!this.options.getLocalIdentity()) return false;
    void this.sendCancel(current.peerNodeId, taskId).catch((error) => {
      this.fail(errorCodeOf(error, "REMOTE_CANCEL_FAILED"));
    });
    return true;
  }

  /** Rejeita tarefas remotas de saída pendentes quando a rede/aba é suspensa (sem apagar cache). */
  abortPending(code: string): void {
    if (this.disposed) return;
    this.epoch += 1;
    if (this.pending.size === 0) return;
    const entries = [...this.pending.entries()];
    this.pending.clear();
    for (const [taskId, entry] of entries) {
      this.reserved.delete(taskId);
      clearTimeout(entry.timer);
      entry.reject(new CooperativeNetworkError(code, "Tarefa remota interrompida."));
    }
    this.record({
      failed: this.snapshot.failed + entries.length,
      lastErrorCode: code,
    });
  }

  /** Limpa todo o estado remoto (troca de conta, desativação, revogação ou descarte local). */
  reset(code: string): void {
    this.epoch += 1;
    const entries = [...this.pending.values()];
    this.pending.clear();
    this.reserved.clear();
    for (const entry of entries) {
      clearTimeout(entry.timer);
      entry.reject(new CooperativeNetworkError(code, "Tarefa remota interrompida."));
    }
    this.inflight.clear();
    this.jobKeys.clear();
    this.taskKeys.clear();
    this.completed.clear();
    if (this.disposed) return;
    this.snapshot = {
      sent: 0,
      succeeded: 0,
      failed: 0,
      received: 0,
      completed: 0,
      duplicates: 0,
      lastErrorCode: null,
    };
    this.options.onChange?.(this.snapshot);
  }

  dispose(): void {
    if (this.disposed) return;
    this.epoch += 1;
    const entries = [...this.pending.values()];
    this.pending.clear();
    this.reserved.clear();
    for (const entry of entries) {
      clearTimeout(entry.timer);
      entry.reject(
        new CooperativeNetworkError("RUNTIME_DISPOSED", "Runtime cooperativo encerrado."),
      );
    }
    this.inflight.clear();
    this.jobKeys.clear();
    this.taskKeys.clear();
    this.completed.clear();
    this.disposed = true;
  }

  private async processFrame(
    fromNodeId: string,
    peerJwk: BrowserPublicJwk | null,
    payload: string,
  ): Promise<void> {
    let record: Record<string, unknown>;
    try {
      record = parseRemoteEnvelope(payload);
    } catch (error) {
      this.fail(errorCodeOf(error, "REMOTE_MESSAGE_INVALID"));
      return;
    }
    const local = this.options.getLocalIdentity();
    if (!local) return;
    if (!peerJwk) {
      this.fail("PEER_NOT_AUTHORIZED");
      return;
    }
    const nowMs = this.options.now();
    if (record.type === "TASK") {
      await this.handleTask(fromNodeId, peerJwk, local, record, nowMs);
    } else if (record.type === "RESULT") {
      await this.handleResult(fromNodeId, peerJwk, local, record, nowMs);
    } else {
      await this.handleCancel(fromNodeId, peerJwk, local, record, nowMs);
    }
  }

  private async handleTask(
    fromNodeId: string,
    peerJwk: BrowserPublicJwk,
    local: PeerIdentity,
    record: Record<string, unknown>,
    nowMs: number,
  ): Promise<void> {
    let task;
    try {
      task = await verifyRemoteTaskMessage(record, {
        peerJwk,
        fromNodeId,
        toNodeId: local.nodeId,
        nowMs,
      });
    } catch (error) {
      this.fail(errorCodeOf(error, "REMOTE_MESSAGE_INVALID"));
      return;
    }
    this.record({ received: this.snapshot.received + 1 });
    let normalized;
    try {
      normalized = validateTaskEnvelope(
        {
          idempotencyKey: task.idempotencyKey,
          task: { kind: task.kind, payload: { dataBase64Url: task.dataBase64Url } },
          timeoutMs: task.timeoutMs,
          cpuMs: task.cpuMs,
        },
        this.options.policy,
      );
    } catch (error) {
      const code = errorCodeOf(error, "TASK_PAYLOAD_INVALID");
      await this.sendFailure(local, fromNodeId, task.taskId, task.attempt, code);
      this.fail(code);
      return;
    }
    const fingerprint = `${normalized.kind}\n${normalized.payload.dataBase64Url}\n${normalized.timeoutMs}\n${normalized.cpuMs}`;
    const key = await remoteJobKey(fromNodeId, normalized.idempotencyKey);
    const waiter = { taskId: task.taskId, attempt: task.attempt };
    const cached = this.completed.get(key);
    if (cached) {
      if (cached.fromNodeId !== fromNodeId || cached.fingerprint !== fingerprint) {
        await this.sendFailure(
          local,
          fromNodeId,
          task.taskId,
          task.attempt,
          "IDEMPOTENCY_CONFLICT",
        );
        return;
      }
      this.record({ duplicates: this.snapshot.duplicates + 1 });
      await this.sendOutcome(local, fromNodeId, task.taskId, task.attempt, {
        status: cached.status,
        result: cached.result,
        errorCode: cached.errorCode,
      });
      return;
    }
    const inflight = this.inflight.get(key);
    if (inflight) {
      if (inflight.fromNodeId !== fromNodeId || inflight.fingerprint !== fingerprint) {
        await this.sendFailure(
          local,
          fromNodeId,
          task.taskId,
          task.attempt,
          "IDEMPOTENCY_CONFLICT",
        );
        return;
      }
      this.addWaiter(key, inflight, waiter);
      this.record({ duplicates: this.snapshot.duplicates + 1 });
      return;
    }
    const existing = this.options.listJobs().find((job) => job.idempotencyKey === key);
    if (existing) {
      const existingFingerprint = `${existing.kind}\n${existing.payload.dataBase64Url}\n${existing.timeoutMs}\n${existing.cpuMs}`;
      if (existingFingerprint !== fingerprint) {
        await this.sendFailure(
          local,
          fromNodeId,
          task.taskId,
          task.attempt,
          "IDEMPOTENCY_CONFLICT",
        );
        return;
      }
      this.record({ duplicates: this.snapshot.duplicates + 1 });
      if (isTerminalStatus(existing.status)) {
        const outcome = jobOutcome(existing);
        this.cacheOutcome(key, {
          fromNodeId,
          fingerprint,
          status: outcome.status,
          result: outcome.result,
          errorCode: outcome.errorCode,
        });
        await this.sendOutcome(local, fromNodeId, task.taskId, task.attempt, outcome);
        return;
      }
      const recovered = {
        fromNodeId,
        fingerprint,
        waiters: [] as Array<{ taskId: string; attempt: number }>,
        jobId: existing.jobId,
        cancelRequested: false,
      };
      this.inflight.set(key, recovered);
      this.jobKeys.set(existing.jobId, key);
      this.addWaiter(key, recovered, waiter);
      return;
    }
    const entry = {
      fromNodeId,
      fingerprint,
      waiters: [] as Array<{ taskId: string; attempt: number }>,
      jobId: null as string | null,
      cancelRequested: false,
    };
    this.inflight.set(key, entry);
    this.addWaiter(key, entry, waiter);
    try {
      const job = await this.options.enqueueIncoming({
        idempotencyKey: key,
        task: { kind: normalized.kind, payload: normalized.payload },
        timeoutMs: normalized.timeoutMs,
        cpuMs: normalized.cpuMs,
      });
      if (this.inflight.get(key) !== entry) {
        await this.options.cancelIncoming(job.jobId).catch(() => undefined);
        return;
      }
      entry.jobId = job.jobId;
      this.jobKeys.set(job.jobId, key);
      if (isTerminalStatus(job.status)) {
        await this.finalizeIncoming(key, entry, job);
      } else if (entry.cancelRequested) {
        await this.options.cancelIncoming(job.jobId);
      }
    } catch (error) {
      if (this.inflight.get(key) !== entry) return;
      this.inflight.delete(key);
      const code = errorCodeOf(error, "REMOTE_TASK_FAILED");
      for (const pendingWaiter of entry.waiters) {
        this.taskKeys.delete(`${entry.fromNodeId}\n${pendingWaiter.taskId}`);
        await this.sendFailure(
          local,
          fromNodeId,
          pendingWaiter.taskId,
          pendingWaiter.attempt,
          code,
        );
      }
      this.fail(code);
    }
  }

  private async handleResult(
    fromNodeId: string,
    peerJwk: BrowserPublicJwk,
    local: PeerIdentity,
    record: Record<string, unknown>,
    nowMs: number,
  ): Promise<void> {
    let resultMessage;
    try {
      resultMessage = await verifyRemoteResultMessage(record, {
        peerJwk,
        fromNodeId,
        toNodeId: local.nodeId,
        nowMs,
      });
    } catch (error) {
      this.fail(errorCodeOf(error, "REMOTE_MESSAGE_INVALID"));
      return;
    }
    const current = this.pending.get(resultMessage.taskId);
    if (!current) return;
    if (current.peerNodeId !== fromNodeId || current.attempt !== resultMessage.attempt) {
      this.rejectPending(resultMessage.taskId, "REMOTE_RESULT_INVALID");
      return;
    }
    if (resultMessage.status === "SUCCEEDED") {
      let result: BrowserTaskResult;
      try {
        result = validateRemoteSuccessResult({
          kind: current.kind,
          result: resultMessage.result,
          expectedDigestBase64Url: current.expectedDigestBase64Url,
          expectedByteLength: current.expectedByteLength,
        });
      } catch {
        this.rejectPending(resultMessage.taskId, "REMOTE_RESULT_INVALID");
        return;
      }
      clearTimeout(current.timer);
      this.pending.delete(resultMessage.taskId);
      this.reserved.delete(resultMessage.taskId);
      this.record({
        succeeded: this.snapshot.succeeded + 1,
      });
      current.resolve({
        taskId: resultMessage.taskId,
        peerNodeId: fromNodeId,
        attempt: resultMessage.attempt,
        status: "SUCCEEDED",
        result,
        errorCode: null,
      });
      return;
    }
    if (resultMessage.result !== null) {
      this.rejectPending(resultMessage.taskId, "REMOTE_RESULT_INVALID");
      return;
    }
    clearTimeout(current.timer);
    this.pending.delete(resultMessage.taskId);
    this.reserved.delete(resultMessage.taskId);
    this.record({
      failed: this.snapshot.failed + 1,
      lastErrorCode: resultMessage.errorCode,
    });
    current.resolve({
      taskId: resultMessage.taskId,
      peerNodeId: fromNodeId,
      attempt: resultMessage.attempt,
      status: resultMessage.status,
      result: null,
      errorCode: resultMessage.errorCode,
    });
  }

  private async handleCancel(
    fromNodeId: string,
    peerJwk: BrowserPublicJwk,
    local: PeerIdentity,
    record: Record<string, unknown>,
    nowMs: number,
  ): Promise<void> {
    let cancelMessage;
    try {
      cancelMessage = await verifyRemoteCancelMessage(record, {
        peerJwk,
        fromNodeId,
        toNodeId: local.nodeId,
        nowMs,
      });
    } catch (error) {
      this.fail(errorCodeOf(error, "REMOTE_MESSAGE_INVALID"));
      return;
    }
    const key = this.taskKeys.get(`${fromNodeId}\n${cancelMessage.taskId}`);
    if (!key) return;
    const entry = this.inflight.get(key);
    if (!entry || !entry.waiters.some((waiter) => waiter.taskId === cancelMessage.taskId)) {
      return;
    }
    entry.cancelRequested = true;
    if (entry.jobId) {
      try {
        await this.options.cancelIncoming(entry.jobId);
      } catch (error) {
        this.fail(errorCodeOf(error, "TASK_CANCEL_FAILED"));
      }
    }
  }

  private addWaiter(
    key: string,
    entry: {
      fromNodeId: string;
      waiters: Array<{ taskId: string; attempt: number }>;
    },
    waiter: { taskId: string; attempt: number },
  ): void {
    if (
      !entry.waiters.some(
        (item) => item.taskId === waiter.taskId && item.attempt === waiter.attempt,
      )
    ) {
      entry.waiters.push(waiter);
    }
    this.taskKeys.set(`${entry.fromNodeId}\n${waiter.taskId}`, key);
  }

  private async finalizeIncoming(
    key: string,
    entry: {
      fromNodeId: string;
      fingerprint: string;
      waiters: Array<{ taskId: string; attempt: number }>;
      jobId: string | null;
    },
    job: BrowserExecutionJob,
  ): Promise<void> {
    if (this.inflight.get(key) !== entry) return;
    this.inflight.delete(key);
    if (entry.jobId) this.jobKeys.delete(entry.jobId);
    this.jobKeys.delete(job.jobId);
    const outcome = jobOutcome(job);
    this.cacheOutcome(key, {
      fromNodeId: entry.fromNodeId,
      fingerprint: entry.fingerprint,
      status: outcome.status,
      result: outcome.result,
      errorCode: outcome.errorCode,
    });
    const waiters = [...entry.waiters];
    for (const waiter of waiters) {
      this.taskKeys.delete(`${entry.fromNodeId}\n${waiter.taskId}`);
    }
    if (outcome.status === "SUCCEEDED") {
      this.record({ completed: this.snapshot.completed + 1 });
    } else if (outcome.errorCode) {
      this.record({ lastErrorCode: outcome.errorCode });
    }
    const local = this.options.getLocalIdentity();
    if (!local) return;
    for (const waiter of waiters) {
      await this.sendOutcome(local, entry.fromNodeId, waiter.taskId, waiter.attempt, outcome);
    }
  }

  private cacheOutcome(
    key: string,
    outcome: {
      fromNodeId: string;
      fingerprint: string;
      status: BrowserRemoteTaskStatus;
      result: BrowserTaskResult | null;
      errorCode: string | null;
    },
  ): void {
    this.completed.delete(key);
    this.completed.set(key, { ...outcome, completedAt: this.options.now() });
    const now = this.options.now();
    for (const [cachedKey, cached] of this.completed) {
      if (now - cached.completedAt > COMPLETED_CACHE_TTL_MS) this.completed.delete(cachedKey);
    }
    while (this.completed.size > MAX_COMPLETED_CACHE) {
      const oldest = this.completed.keys().next().value;
      if (oldest === undefined) break;
      this.completed.delete(oldest);
    }
  }

  private rejectPending(taskId: string, code: string): void {
    const current = this.pending.get(taskId);
    if (!current) return;
    clearTimeout(current.timer);
    this.pending.delete(taskId);
    this.reserved.delete(taskId);
    this.record({ failed: this.snapshot.failed + 1, lastErrorCode: code });
    current.reject(
      new CooperativeNetworkError(code, "Resultado remoto inválido ou não confiável."),
    );
  }

  private async sendCancel(peerNodeId: string, taskId: string): Promise<void> {
    const local = this.options.getLocalIdentity();
    if (!local) {
      throw new CooperativeNetworkError(
        "NOT_ACTIVE",
        "A participação precisa estar ativa para cancelar a tarefa remota.",
      );
    }
    const issuedAt = this.options.now();
    const raw = await createRemoteCancelMessage({
      privateKey: local.privateKey,
      taskId,
      fromNodeId: local.nodeId,
      toNodeId: peerNodeId,
      issuedAt,
      expiresAt: issuedAt + REMOTE_CANCEL_TTL_MS,
    });
    this.options.sendFrame(peerNodeId, "execution", raw);
  }

  private async sendOutcome(
    local: PeerIdentity,
    toNodeId: string,
    taskId: string,
    attempt: number,
    outcome: {
      status: BrowserRemoteTaskStatus;
      result: BrowserTaskResult | null;
      errorCode: string | null;
    },
  ): Promise<void> {
    try {
      const issuedAt = this.options.now();
      const raw = await createRemoteResultMessage({
        privateKey: local.privateKey,
        taskId,
        fromNodeId: local.nodeId,
        toNodeId,
        attempt,
        issuedAt,
        expiresAt: issuedAt + REMOTE_RESULT_TTL_MS,
        status: outcome.status,
        result: outcome.result,
        errorCode: outcome.errorCode,
      });
      this.options.sendFrame(toNodeId, "execution", raw);
    } catch (error) {
      this.fail(errorCodeOf(error, "REMOTE_SEND_FAILED"));
    }
  }

  private async sendFailure(
    local: PeerIdentity,
    toNodeId: string,
    taskId: string,
    attempt: number,
    errorCode: string,
  ): Promise<void> {
    await this.sendOutcome(local, toNodeId, taskId, attempt, {
      status: "FAILED",
      result: null,
      errorCode,
    });
  }

  private fail(code: string): void {
    this.record({ lastErrorCode: code });
  }

  private record(patch: Partial<BrowserRemoteSnapshot>): void {
    if (this.disposed) return;
    this.snapshot = { ...this.snapshot, ...patch };
    this.options.onChange?.(this.snapshot);
  }
}
