import type { BrowserExecutionJob } from "@/types/application/cooperative-network/browser-execution-job";
import type { BrowserExecutionStore } from "@/types/application/cooperative-network/browser-execution-store";

import { copyExecutionJob } from "./job-copy";

/** Store em memória da fila de execução, usado em testes e como padrão sem IndexedDB. */
export class MemoryBrowserExecutionStore implements BrowserExecutionStore {
  private readonly records = new Map<string, Map<string, BrowserExecutionJob>>();

  async list(ownerUserId: string): Promise<BrowserExecutionJob[]> {
    const ownerJobs = this.records.get(ownerUserId);
    if (!ownerJobs) return [];
    return [...ownerJobs.values()].map(copyExecutionJob);
  }

  async save(job: BrowserExecutionJob): Promise<void> {
    let ownerJobs = this.records.get(job.ownerUserId);
    if (!ownerJobs) {
      ownerJobs = new Map();
      this.records.set(job.ownerUserId, ownerJobs);
    }
    ownerJobs.set(job.jobId, copyExecutionJob(job));
  }

  async delete(ownerUserId: string, jobId: string): Promise<void> {
    this.records.get(ownerUserId)?.delete(jobId);
  }

  async clear(ownerUserId: string): Promise<void> {
    this.records.delete(ownerUserId);
  }
}
