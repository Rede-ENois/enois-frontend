import type { BrowserExecutionJobStatus } from "./browser-execution-job-status";
import type { BrowserTaskKind } from "./browser-task-kind";
import type { BrowserTaskPayload } from "./browser-task-payload";
import type { BrowserTaskResult } from "./browser-task-result";

/**
 * Registro persistido da fila local de execução.
 *
 * <p>Jobs não terminais sobrevivem a recarga/suspensão para recuperação; jobs terminais recentes
 * ficam guardados para idempotência e contagem local, e são podados por `maxTerminalJobs`.</p>
 */
export type BrowserExecutionJob = {
  version: 1;
  ownerUserId: string;
  jobId: string;
  idempotencyKey: string;
  kind: BrowserTaskKind;
  payload: BrowserTaskPayload;
  payloadBytes: number;
  timeoutMs: number;
  cpuMs: number;
  attempts: number;
  status: BrowserExecutionJobStatus;
  result: BrowserTaskResult | null;
  errorCode: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
};
