import type { BrowserExecutionJob } from "@/types/application/cooperative-network/browser-execution-job";

/** Cópia defensiva de um job para não vazar referência mutável do executor/store. */
export function copyExecutionJob(job: BrowserExecutionJob): BrowserExecutionJob {
  return {
    ...job,
    payload: { ...job.payload },
    result: job.result ? { ...job.result } : null,
  };
}
