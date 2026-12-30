import type { BrowserExecutionJob } from "@/types/application/cooperative-network/browser-execution-job";
import type { BrowserExecutionJobStatus } from "@/types/application/cooperative-network/browser-execution-job-status";
import type { BrowserExecutionLocks } from "@/types/application/cooperative-network/browser-execution-locks";
import type { BrowserExecutionPolicy } from "@/types/application/cooperative-network/browser-execution-policy";
import type { BrowserExecutionSnapshot } from "@/types/application/cooperative-network/browser-execution-snapshot";
import type { BrowserExecutionStore } from "@/types/application/cooperative-network/browser-execution-store";
import type { BrowserTaskPayload } from "@/types/application/cooperative-network/browser-task-payload";
import type { BrowserTaskResult } from "@/types/application/cooperative-network/browser-task-result";
import type { BrowserWorkerFactory } from "@/types/application/cooperative-network/browser-worker-factory";
import type { BrowserWorkerRequest } from "@/types/application/cooperative-network/browser-worker-request";
import type { BrowserWorkerResponse } from "@/types/application/cooperative-network/browser-worker-response";

import { CooperativeNetworkError } from "../runtime/cooperative-error";
import { DEFAULT_EXECUTION_POLICY, MIN_TASK_CPU_MS, MIN_TASK_TIMEOUT_MS } from "./execution-policy";
import { copyExecutionJob } from "./job-copy";
import { sha256Base64Url } from "./sha256";
import {
  decodeTaskPayload,
  isBrowserTaskKind,
  validateTaskEnvelope,
  validateTaskResult,
} from "./task-contract";
import { BrowserWorkerRunner } from "./worker-runner";

const JOB_STATUSES: BrowserExecutionJobStatus[] = [
  "QUEUED",
  "RUNNING",
  "SUCCEEDED",
  "FAILED",
  "CANCELLED",
  "TIMED_OUT",
];
const TERMINAL_STATUSES: BrowserExecutionJobStatus[] = [
  "SUCCEEDED",
  "FAILED",
  "CANCELLED",
  "TIMED_OUT",
];
const SAFE_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const MAX_ERROR_CODE_LENGTH = 64;

function isTerminalStatus(status: BrowserExecutionJobStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

function isJobStatus(value: unknown): value is BrowserExecutionJobStatus {
  return typeof value === "string" && (JOB_STATUSES as string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sameResult(raw: unknown, result: BrowserTaskResult | null): boolean {
  if (result === null) return raw === null;
  if (!isRecord(raw)) return false;
  return (
    raw.kind === result.kind &&
    raw.digestBase64Url === result.digestBase64Url &&
    raw.byteLength === result.byteLength
  );
}

function errorCodeOf(error: unknown): string {
  return error instanceof CooperativeNetworkError ? error.code : "WORKER_ERROR";
}

function errorMessageOf(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function randomJobId(): string {
  const cryptoObject = globalThis.crypto;
  if (!cryptoObject) {
    throw new CooperativeNetworkError(
      "CRYPTO_UNAVAILABLE",
      "WebCrypto indisponível para identificar a tarefa local.",
    );
  }
  if (typeof cryptoObject.randomUUID === "function") {
    return `job_${cryptoObject.randomUUID()}`;
  }
  const bytes = new Uint8Array(16);
  cryptoObject.getRandomValues(bytes);
  let hex = "";
  for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
  return `job_${hex}`;
}

/**
 * Executor local do Browser Node (Etapa C).
 *
 * <p>Fila persistida por conta dona, uma tarefa por vez em Web Worker dedicado (um worker novo por
 * job), idempotência por `idempotencyKey`, timeout/cancelamento com `terminate()`, teto de fila,
 * entrada e saída, e validação independente do digest na thread principal. O executor só executa
 * quando `resume()` é chamado pelo runtime (opt-in + processamento permitido + aba visível); ao
 * pausar, o job em andamento volta para a fila sem gastar tentativa. Nada aqui faz rede nem
 * executa código recebido: o worker só aceita o contrato tipado de `worker-core`.</p>
 */
export class BrowserTaskExecutor {
  private readonly store: BrowserExecutionStore;
  private readonly createWorker: BrowserWorkerFactory | null;
  private readonly locks: BrowserExecutionLocks | null;
  private readonly policy: BrowserExecutionPolicy;
  private readonly now: () => number;
  private readonly verifyDigest: (bytes: Uint8Array<ArrayBuffer>) => Promise<string>;
  private readonly onChange: ((snapshot: BrowserExecutionSnapshot) => void) | null;
  private readonly jobListeners = new Set<(job: BrowserExecutionJob) => void>();

  private ownerUserId: string | null = null;
  private jobs: BrowserExecutionJob[] = [];
  private loaded = false;
  private paused = true;
  private available: boolean;
  private storeError = false;
  private lastStoreErrorCode: string | null = null;
  private running: {
    jobId: string;
    runner: BrowserWorkerRunner;
    token: number;
  } | null = null;
  private pumping = false;
  private parkOnCancel = false;
  private runToken = 0;
  private loadToken = 0;
  private enqueueTail: Promise<void> = Promise.resolve();
  private disposed = false;

  constructor(options: {
    store: BrowserExecutionStore;
    createWorker: BrowserWorkerFactory | null;
    locks?: BrowserExecutionLocks | null;
    policy?: BrowserExecutionPolicy;
    now?: () => number;
    verifyDigest?: (bytes: Uint8Array<ArrayBuffer>) => Promise<string>;
    onChange?: (snapshot: BrowserExecutionSnapshot) => void;
  }) {
    this.store = options.store;
    this.createWorker = options.createWorker;
    this.locks = options.locks ?? null;
    this.available = Boolean(options.createWorker);
    this.policy = options.policy ?? DEFAULT_EXECUTION_POLICY;
    this.now = options.now ?? (() => Date.now());
    this.verifyDigest = options.verifyDigest ?? sha256Base64Url;
    this.onChange = options.onChange ?? null;
  }

  /** Observa jobs que chegam a estado terminal (para o coordenador remoto responder ao par). */
  onJobChange(listener: (job: BrowserExecutionJob) => void): () => void {
    this.jobListeners.add(listener);
    return () => {
      this.jobListeners.delete(listener);
    };
  }

  private notifyJobChange(job: BrowserExecutionJob): void {
    if (this.disposed) return;
    for (const listener of this.jobListeners) {
      listener(copyExecutionJob(job));
    }
  }

  getSnapshot(): BrowserExecutionSnapshot {
    let state: BrowserExecutionSnapshot["state"];
    if (!this.available) state = "unavailable";
    else if (this.storeError) state = "error";
    else if (this.paused) state = "paused";
    else if (this.running || this.pumping) state = "running";
    else state = "idle";

    let lastFailureCode: string | null = null;
    for (let index = this.jobs.length - 1; index >= 0; index -= 1) {
      const job = this.jobs[index];
      if (job.status === "FAILED" || job.status === "TIMED_OUT") {
        lastFailureCode = job.errorCode;
        break;
      }
    }

    return {
      state,
      workerSupported: this.available,
      queued: this.jobs.filter((job) => job.status === "QUEUED").length,
      running: Boolean(this.running),
      completed: this.jobs.filter((job) => job.status === "SUCCEEDED").length,
      failed: this.jobs.filter((job) => job.status === "FAILED" || job.status === "TIMED_OUT")
        .length,
      lastErrorCode: lastFailureCode ?? this.lastStoreErrorCode,
    };
  }

  /** Carrega a fila da conta, recupera jobs RUNNING interrompidos e revalida os registros. */
  async load(ownerUserId: string): Promise<void> {
    if (this.disposed) return;
    if (this.ownerUserId === ownerUserId && this.loaded && !this.storeError) {
      this.emit();
      return;
    }
    this.loadToken += 1;
    const token = this.loadToken;
    this.stopRunningForLifecycle();
    this.ownerUserId = ownerUserId;
    this.loaded = false;
    this.paused = true;
    this.storeError = false;
    this.lastStoreErrorCode = null;
    this.jobs = [];
    this.emit();

    let listed: BrowserExecutionJob[];
    try {
      listed = await this.store.list(ownerUserId);
    } catch {
      if (this.disposed || token !== this.loadToken || this.ownerUserId !== ownerUserId) return;
      this.markStoreError();
      this.emit();
      return;
    }
    if (this.disposed || token !== this.loadToken || this.ownerUserId !== ownerUserId) return;

    const normalized = this.normalizeJobs(listed, ownerUserId);
    this.jobs = normalized.jobs;
    this.loaded = true;
    for (const removeId of normalized.removeIds) {
      try {
        await this.store.delete(ownerUserId, removeId);
      } catch {
        this.markStoreError();
        break;
      }
      if (this.disposed || token !== this.loadToken || this.ownerUserId !== ownerUserId) return;
    }
    for (const changed of this.storeError ? [] : normalized.changed) {
      if (!(await this.persist(changed))) break;
      if (this.disposed || token !== this.loadToken || this.ownerUserId !== ownerUserId) return;
    }
    if (!this.storeError) await this.pruneTerminal(ownerUserId);
    if (this.disposed || token !== this.loadToken || this.ownerUserId !== ownerUserId) return;
    this.emit();
  }

  detach(): void {
    if (this.disposed) return;
    this.loadToken += 1;
    this.stopRunningForLifecycle();
    this.ownerUserId = null;
    this.jobs = [];
    this.loaded = false;
    this.paused = true;
    this.storeError = false;
    this.lastStoreErrorCode = null;
    this.emit();
  }

  /** Enfileira uma tarefa (idempotente) sem rodar se pausado; o worker só nasce ao iniciar. */
  enqueue(ownerUserId: string, input: unknown): Promise<BrowserExecutionJob> {
    const result = this.enqueueTail.then(() => this.enqueueInternal(ownerUserId, input));
    this.enqueueTail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  private async enqueueInternal(ownerUserId: string, input: unknown): Promise<BrowserExecutionJob> {
    if (!this.available) {
      throw new CooperativeNetworkError(
        "WORKER_UNSUPPORTED",
        "Este navegador não oferece Web Worker isolado para executar tarefas.",
      );
    }
    if (this.storeError) {
      throw new CooperativeNetworkError(
        "EXECUTION_STORE_UNAVAILABLE",
        "Não foi possível ler nem gravar a fila local de execução.",
      );
    }
    if (!this.loaded || this.ownerUserId !== ownerUserId) {
      throw new CooperativeNetworkError(
        "NOT_READY",
        "A fila local desta conta ainda não foi carregada.",
      );
    }
    const validated = validateTaskEnvelope(input, this.policy);
    const existing = this.jobs.find((job) => job.idempotencyKey === validated.idempotencyKey);
    if (existing) {
      const sameRequest =
        existing.kind === validated.kind &&
        existing.payload.dataBase64Url === validated.payload.dataBase64Url &&
        existing.timeoutMs === validated.timeoutMs &&
        existing.cpuMs === validated.cpuMs;
      if (!sameRequest) {
        throw new CooperativeNetworkError(
          "IDEMPOTENCY_CONFLICT",
          "Esta chave de idempotência já foi usada com outra tarefa ou outros limites.",
        );
      }
      return copyExecutionJob(existing);
    }

    const activeJobs = this.jobs.filter((job) => !isTerminalStatus(job.status));
    const activeBytes = activeJobs.reduce((total, job) => total + job.payloadBytes, 0);
    if (
      activeJobs.length >= this.policy.maxQueueItems ||
      activeBytes + validated.payloadBytes > this.policy.maxQueueBytes
    ) {
      throw new CooperativeNetworkError(
        "QUEUE_FULL",
        "Fila local cheia: aguarde tarefas terminarem antes de enviar mais.",
      );
    }

    let jobId = randomJobId();
    while (this.jobs.some((job) => job.jobId === jobId)) jobId = randomJobId();
    const job: BrowserExecutionJob = {
      version: 1,
      ownerUserId,
      jobId,
      idempotencyKey: validated.idempotencyKey,
      kind: validated.kind,
      payload: validated.payload,
      payloadBytes: validated.payloadBytes,
      timeoutMs: validated.timeoutMs,
      cpuMs: validated.cpuMs,
      attempts: 0,
      status: "QUEUED",
      result: null,
      errorCode: null,
      createdAt: this.isoNow(),
      startedAt: null,
      finishedAt: null,
    };
    if (!(await this.persist(job))) {
      this.emit();
      throw new CooperativeNetworkError(
        "EXECUTION_STORE_UNAVAILABLE",
        "Não foi possível gravar a tarefa na fila local.",
      );
    }
    this.jobs = [...this.jobs, copyExecutionJob(job)].sort(compareJobs);
    this.emit();
    if (!this.paused) this.startNext();
    return copyExecutionJob(job);
  }

  list(ownerUserId: string): BrowserExecutionJob[] {
    if (this.ownerUserId !== ownerUserId) return [];
    return this.jobs.map(copyExecutionJob);
  }

  get(ownerUserId: string, jobId: string): BrowserExecutionJob | null {
    if (this.ownerUserId !== ownerUserId) return null;
    const job = this.findJob(jobId);
    return job ? copyExecutionJob(job) : null;
  }

  async cancel(ownerUserId: string, jobId: string): Promise<BrowserExecutionJob> {
    if (this.ownerUserId !== ownerUserId) {
      throw new CooperativeNetworkError(
        "NOT_READY",
        "A fila local desta conta não está carregada.",
      );
    }
    const job = this.findJob(jobId);
    if (!job) {
      throw new CooperativeNetworkError("TASK_NOT_FOUND", "Tarefa local não encontrada.");
    }
    if (isTerminalStatus(job.status)) return copyExecutionJob(job);
    const cancelled = this.finishJob(job, {
      status: "CANCELLED",
      result: null,
      errorCode: "TASK_CANCELLED",
    });
    this.replaceJob(cancelled);
    const saved = await this.persist(cancelled);
    this.notifyJobChange(cancelled);
    const running = this.running;
    if (running?.jobId === jobId) {
      this.parkOnCancel = false;
      running.runner.cancel();
    }
    if (saved) await this.pruneTerminal(ownerUserId);
    this.emit();
    return copyExecutionJob(cancelled);
  }

  /** Pausa o processamento e devolve o job em andamento para a fila (sem gastar tentativa). */
  pause(): void {
    if (this.disposed) return;
    this.paused = true;
    if (this.running) {
      this.parkOnCancel = true;
      this.running.runner.cancel();
    }
    this.emit();
  }

  resume(): void {
    if (this.disposed) return;
    if (!this.available || this.storeError || !this.loaded || !this.ownerUserId) {
      this.emit();
      return;
    }
    this.paused = false;
    this.parkOnCancel = false;
    this.emit();
    this.startNext();
  }

  /** Limpa a fila local (revogação/descarte) e encerra qualquer worker em execução. */
  async clear(ownerUserId: string): Promise<void> {
    this.paused = true;
    this.stopRunningForLifecycle();
    if (this.ownerUserId === ownerUserId) {
      this.jobs = [];
      this.emit();
    }
    await this.enqueueTail.catch(() => undefined);
    let failed = false;
    try {
      await this.store.clear(ownerUserId);
    } catch {
      failed = true;
    }
    if (this.ownerUserId === ownerUserId) {
      this.jobs = [];
      this.loaded = true;
      if (failed) this.markStoreError();
      this.emit();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loadToken += 1;
    this.stopRunningForLifecycle();
    this.jobs = [];
    this.ownerUserId = null;
    this.loaded = false;
  }

  private startNext(): void {
    if (this.pumping || this.running) return;
    if (
      !this.available ||
      this.storeError ||
      this.paused ||
      !this.loaded ||
      !this.ownerUserId ||
      this.disposed
    ) {
      return;
    }
    const next = this.jobs.find((job) => job.status === "QUEUED");
    if (!next) return;
    this.pumping = true;
    void this.runJob(next.jobId, this.runToken);
  }

  private async runJob(jobId: string, token: number): Promise<void> {
    const original = this.findJob(jobId);
    if (!original || original.status !== "QUEUED" || !this.ownerUserId) {
      this.pumping = false;
      this.emit();
      return;
    }
    const ownerUserId = this.ownerUserId;
    const started = this.finishStart(original);
    this.replaceJob(started);
    if (!(await this.persist(started))) {
      this.replaceJob(copyExecutionJob(original));
      this.pumping = false;
      this.emit();
      return;
    }
    if (this.disposed || token !== this.runToken || this.ownerUserId !== ownerUserId) return;
    const live = this.findJob(jobId);
    if (!live || live.status !== "RUNNING") {
      this.pumping = false;
      this.emit();
      return;
    }
    if (this.paused) {
      await this.parkJob(live, original.attempts, token);
      return;
    }
    const createWorker = this.createWorker;
    if (!createWorker) {
      await this.failTerminally(ownerUserId, live, "WORKER_UNSUPPORTED", token);
      return;
    }
    let decoded;
    try {
      decoded = decodeTaskPayload(live.payload);
    } catch (error) {
      await this.failTerminally(ownerUserId, live, errorCodeOf(error), token);
      return;
    }
    const request: BrowserWorkerRequest = {
      protocol: 1,
      type: "execute",
      jobId: live.jobId,
      kind: live.kind,
      payload: live.payload,
      cpuMs: live.cpuMs,
    };
    const runner = new BrowserWorkerRunner(createWorker, request, live.timeoutMs);
    this.running = { jobId, runner, token };
    this.emit();

    // Coordenação entre abas (etapa D): adquire um lock exclusivo por job antes de executar.
    // Se outra aba já detém o lock, o job volta para a fila sem gastar tentativa.
    const lockTtlMs = live.timeoutMs + 30_000;
    const lockAcquired = this.locks ? await this.locks.acquire(jobId, lockTtlMs) : true;
    if (!lockAcquired) {
      const returned = {
        ...copyExecutionJob(live),
        status: "QUEUED" as BrowserExecutionJobStatus,
        startedAt: null,
        attempts: Math.max(0, live.attempts - 1),
      };
      this.replaceJob(returned);
      await this.persist(returned);
      this.running = null;
      this.pumping = false;
      this.emit();
      if (!this.paused && !this.storeError) this.startNext();
      return;
    }
    let lockReleased = false;
    try {
      let response: BrowserWorkerResponse | null = null;
      let failure: unknown = null;
      try {
        response = await runner.promise;
      } catch (error) {
        failure = error;
      }
      if (this.disposed || token !== this.runToken || this.ownerUserId !== ownerUserId) return;
      const liveAfter = this.findJob(jobId);
      if (!liveAfter) {
        this.running = null;
        this.pumping = false;
        this.emit();
        return;
      }
      if (liveAfter.status !== "RUNNING") {
        this.running = null;
        this.pumping = false;
        this.emit();
        if (!this.paused && !this.storeError) this.startNext();
        return;
      }

      if (failure === null && response && response.type === "result") {
        try {
          const result = validateTaskResult(liveAfter.kind, response.result);
          const outputBytes = new TextEncoder().encode(JSON.stringify(result)).byteLength;
          if (
            result.byteLength !== liveAfter.payloadBytes ||
            outputBytes > this.policy.maxOutputBytes
          ) {
            throw new CooperativeNetworkError(
              "RESULT_INVALID",
              "Resultado do worker diverge do tamanho ou do teto local.",
            );
          }
          const expected = await this.verifyDigest(decoded.bytes);
          if (expected !== result.digestBase64Url) {
            throw new CooperativeNetworkError(
              "RESULT_INVALID",
              "Digest do resultado não confere com o payload verificado na thread principal.",
            );
          }
          if (this.disposed || token !== this.runToken || this.ownerUserId !== ownerUserId) return;
          const current = this.findJob(jobId);
          if (!current || current.status !== "RUNNING") {
            this.running = null;
            this.pumping = false;
            this.emit();
            return;
          }
          await this.completeJob(
            ownerUserId,
            current,
            this.finishJob(current, { status: "SUCCEEDED", result, errorCode: null }),
            token,
          );
          return;
        } catch (error) {
          failure = error;
        }
      } else if (failure === null) {
        failure = new CooperativeNetworkError(
          "RESULT_INVALID",
          "Resposta do worker sem resultado.",
        );
      }
      if (this.disposed || token !== this.runToken || this.ownerUserId !== ownerUserId) return;
      const current = this.findJob(jobId);
      if (!current || current.status !== "RUNNING") {
        this.running = null;
        this.pumping = false;
        this.emit();
        return;
      }
      const code = errorCodeOf(failure);
      if (code === "TASK_CANCELLED" && this.parkOnCancel) {
        await this.parkJob(current, Math.max(0, current.attempts - 1), token);
        return;
      }
      const retryable = code === "WORKER_ERROR" || code === "WORKER_FAILED";
      if (retryable && current.attempts < Math.max(1, this.policy.maxAttempts)) {
        const retried: BrowserExecutionJob = {
          ...copyExecutionJob(current),
          status: "QUEUED",
          startedAt: null,
          finishedAt: null,
          errorCode: null,
          result: null,
        };
        this.replaceJob(retried);
        await this.persist(retried);
        if (this.disposed || token !== this.runToken || this.ownerUserId !== ownerUserId) return;
        this.running = null;
        this.pumping = false;
        this.emit();
        if (!this.paused && !this.storeError) this.startNext();
        return;
      }
      if (code === "WORKER_UNSUPPORTED") this.available = false;
      const status: BrowserExecutionJobStatus =
        code === "TASK_TIMEOUT" ? "TIMED_OUT" : code === "TASK_CANCELLED" ? "CANCELLED" : "FAILED";
      await this.completeJob(
        ownerUserId,
        current,
        this.finishJob(current, { status, result: null, errorCode: code }),
        token,
      );
    } finally {
      lockReleased = true;
      if (this.locks) await this.locks.release(jobId);
    }
  }

  private finishStart(job: BrowserExecutionJob): BrowserExecutionJob {
    return {
      ...copyExecutionJob(job),
      status: "RUNNING",
      attempts: job.attempts + 1,
      startedAt: this.isoNow(),
      finishedAt: null,
      errorCode: null,
      result: null,
    };
  }

  private finishJob(
    job: BrowserExecutionJob,
    outcome: {
      status: BrowserExecutionJobStatus;
      result: BrowserTaskResult | null;
      errorCode: string | null;
    },
  ): BrowserExecutionJob {
    return {
      ...copyExecutionJob(job),
      status: outcome.status,
      result: outcome.result ? { ...outcome.result } : null,
      errorCode: outcome.errorCode,
      finishedAt: this.isoNow(),
    };
  }

  private async parkJob(
    job: BrowserExecutionJob,
    restoredAttempts: number,
    token: number,
  ): Promise<void> {
    const parked: BrowserExecutionJob = {
      ...copyExecutionJob(job),
      status: "QUEUED",
      attempts: Math.max(0, restoredAttempts),
      startedAt: null,
      finishedAt: null,
      errorCode: null,
      result: null,
    };
    this.replaceJob(parked);
    await this.persist(parked);
    if (this.disposed || token !== this.runToken) return;
    this.running = null;
    this.pumping = false;
    this.emit();
  }

  private async failTerminally(
    ownerUserId: string,
    job: BrowserExecutionJob,
    errorCode: string,
    token: number,
  ): Promise<void> {
    if (errorCode === "WORKER_UNSUPPORTED") this.available = false;
    await this.completeJob(
      ownerUserId,
      job,
      this.finishJob(job, { status: "FAILED", result: null, errorCode }),
      token,
    );
  }

  private async completeJob(
    ownerUserId: string,
    current: BrowserExecutionJob,
    finished: BrowserExecutionJob,
    token: number,
  ): Promise<void> {
    this.replaceJob(finished);
    this.running = null;
    const saved = await this.persist(finished);
    if (this.disposed || token !== this.runToken || this.ownerUserId !== ownerUserId) return;
    this.notifyJobChange(finished);
    if (saved) await this.pruneTerminal(ownerUserId);
    if (this.disposed || token !== this.runToken || this.ownerUserId !== ownerUserId) return;
    this.pumping = false;
    this.emit();
    if (!this.paused && !this.storeError) this.startNext();
  }

  private normalizeJobs(rawJobs: BrowserExecutionJob[], ownerUserId: string) {
    const jobs: BrowserExecutionJob[] = [];
    const changed: BrowserExecutionJob[] = [];
    const removeIds: string[] = [];
    const seenIds = new Set<string>();
    const seenKeys = new Set<string>();
    for (const raw of rawJobs) {
      if (!isRecord(raw) || typeof raw.jobId !== "string" || !SAFE_ID_PATTERN.test(raw.jobId)) {
        continue;
      }
      const rawJobId = raw.jobId;
      const normalized = this.normalizeJob(raw, ownerUserId);
      if (!normalized) {
        removeIds.push(rawJobId);
        continue;
      }
      const { job, repaired } = normalized;
      if (seenIds.has(job.jobId)) continue;
      if (seenKeys.has(job.idempotencyKey)) {
        removeIds.push(job.jobId);
        continue;
      }
      seenIds.add(job.jobId);
      seenKeys.add(job.idempotencyKey);
      if (job.status === "RUNNING") {
        if (job.attempts >= Math.max(1, this.policy.maxAttempts)) {
          const failed: BrowserExecutionJob = {
            ...job,
            status: "FAILED",
            result: null,
            errorCode: "TASK_INTERRUPTED",
            finishedAt: this.isoNow(),
          };
          jobs.push(failed);
          changed.push(failed);
        } else {
          const queued: BrowserExecutionJob = {
            ...job,
            status: "QUEUED",
            startedAt: null,
            finishedAt: null,
            errorCode: null,
            result: null,
          };
          jobs.push(queued);
          changed.push(queued);
        }
      } else {
        jobs.push(job);
        if (repaired) changed.push(job);
      }
    }
    jobs.sort(compareJobs);
    return { jobs, changed, removeIds };
  }

  private normalizeJob(
    raw: Record<string, unknown>,
    ownerUserId: string,
  ): { job: BrowserExecutionJob; repaired: boolean } | null {
    if (!isRecord(raw)) return null;
    if (raw.version !== 1 || raw.ownerUserId !== ownerUserId) return null;
    if (typeof raw.jobId !== "string" || !SAFE_ID_PATTERN.test(raw.jobId)) return null;
    if (typeof raw.idempotencyKey !== "string" || !SAFE_ID_PATTERN.test(raw.idempotencyKey)) {
      return null;
    }
    if (!isBrowserTaskKind(raw.kind)) return null;
    let payload: BrowserTaskPayload;
    let payloadBytes: number;
    try {
      const decoded = decodeTaskPayload(raw.payload);
      payload = decoded.payload;
      payloadBytes = decoded.payloadBytes;
    } catch {
      return null;
    }
    if (payloadBytes > this.policy.maxInputBytes) return null;
    if (!isJobStatus(raw.status)) return null;
    const status = raw.status;
    if (
      typeof raw.attempts !== "number" ||
      !Number.isInteger(raw.attempts) ||
      raw.attempts < 0 ||
      raw.attempts > 1_000_000
    ) {
      return null;
    }
    const timeoutMs =
      typeof raw.timeoutMs === "number" &&
      Number.isInteger(raw.timeoutMs) &&
      raw.timeoutMs >= MIN_TASK_TIMEOUT_MS &&
      raw.timeoutMs <= this.policy.maxTimeoutMs
        ? raw.timeoutMs
        : this.policy.defaultTimeoutMs;
    const cpuMs =
      typeof raw.cpuMs === "number" &&
      Number.isInteger(raw.cpuMs) &&
      raw.cpuMs >= MIN_TASK_CPU_MS &&
      raw.cpuMs <= this.policy.maxCpuMs &&
      raw.cpuMs <= timeoutMs
        ? raw.cpuMs
        : Math.min(this.policy.defaultCpuMs, timeoutMs);
    const createdAt =
      typeof raw.createdAt === "string" && Number.isFinite(Date.parse(raw.createdAt))
        ? raw.createdAt
        : this.isoNow();
    let result: BrowserTaskResult | null = null;
    let errorCode =
      typeof raw.errorCode === "string" && raw.errorCode.length <= MAX_ERROR_CODE_LENGTH
        ? raw.errorCode
        : null;
    let finalStatus: BrowserExecutionJobStatus = status;
    if (status === "SUCCEEDED") {
      try {
        result = validateTaskResult(raw.kind, raw.result);
      } catch {
        finalStatus = "FAILED";
        errorCode = "RESULT_INVALID";
        result = null;
      }
    }
    const terminal = isTerminalStatus(finalStatus);
    const startedAt =
      typeof raw.startedAt === "string" && Number.isFinite(Date.parse(raw.startedAt))
        ? raw.startedAt
        : finalStatus === "RUNNING"
          ? this.isoNow()
          : null;
    const finishedAt =
      typeof raw.finishedAt === "string" && Number.isFinite(Date.parse(raw.finishedAt))
        ? raw.finishedAt
        : terminal
          ? this.isoNow()
          : null;
    const job: BrowserExecutionJob = {
      version: 1,
      ownerUserId,
      jobId: raw.jobId,
      idempotencyKey: raw.idempotencyKey,
      kind: raw.kind,
      payload,
      payloadBytes,
      timeoutMs,
      cpuMs,
      attempts: raw.attempts,
      status: finalStatus,
      result,
      errorCode: terminal ? errorCode : null,
      createdAt,
      startedAt: finalStatus === "QUEUED" ? null : startedAt,
      finishedAt,
    };
    const repaired =
      raw.status !== job.status ||
      raw.payloadBytes !== job.payloadBytes ||
      raw.timeoutMs !== job.timeoutMs ||
      raw.cpuMs !== job.cpuMs ||
      raw.createdAt !== job.createdAt ||
      raw.errorCode !== job.errorCode ||
      raw.startedAt !== job.startedAt ||
      raw.finishedAt !== job.finishedAt ||
      !sameResult(raw.result, job.result);
    return { job, repaired };
  }

  private async pruneTerminal(ownerUserId: string): Promise<void> {
    const limit = Math.max(0, this.policy.maxTerminalJobs);
    const terminals = this.jobs.filter((job) => isTerminalStatus(job.status));
    if (terminals.length <= limit) return;
    const ordered = [...terminals].sort((a, b) =>
      (a.finishedAt ?? a.createdAt).localeCompare(b.finishedAt ?? b.createdAt),
    );
    const removeIds = new Set(ordered.slice(0, ordered.length - limit).map((job) => job.jobId));
    this.jobs = this.jobs.filter((job) => !removeIds.has(job.jobId));
    for (const jobId of removeIds) {
      try {
        await this.store.delete(ownerUserId, jobId);
      } catch {
        if (this.ownerUserId === ownerUserId) this.markStoreError();
        return;
      }
    }
  }

  private async persist(job: BrowserExecutionJob): Promise<boolean> {
    try {
      await this.store.save(job);
      return true;
    } catch {
      this.markStoreError();
      return false;
    }
  }

  private markStoreError(): void {
    this.storeError = true;
    this.lastStoreErrorCode = "EXECUTION_STORE_UNAVAILABLE";
  }

  private stopRunningForLifecycle(): void {
    this.runToken += 1;
    const running = this.running;
    this.running = null;
    this.pumping = false;
    this.parkOnCancel = false;
    if (running) running.runner.cancel();
  }

  private findJob(jobId: string): BrowserExecutionJob | null {
    return this.jobs.find((job) => job.jobId === jobId) ?? null;
  }

  private replaceJob(job: BrowserExecutionJob): void {
    this.jobs = this.jobs.map((item) => (item.jobId === job.jobId ? copyExecutionJob(job) : item));
  }

  private isoNow(): string {
    return new Date(this.now()).toISOString();
  }

  private emit(): void {
    if (this.disposed || !this.onChange) return;
    this.onChange(this.getSnapshot());
  }
}

function compareJobs(a: BrowserExecutionJob, b: BrowserExecutionJob): number {
  return a.createdAt.localeCompare(b.createdAt);
}
