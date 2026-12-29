import type { BrowserExecutionJob } from "./browser-execution-job";

/** Porta de persistência da fila local de execução (IndexedDB em produção, memória em testes). */
export interface BrowserExecutionStore {
  list(ownerUserId: string): Promise<BrowserExecutionJob[]>;
  save(job: BrowserExecutionJob): Promise<void>;
  delete(ownerUserId: string, jobId: string): Promise<void>;
  clear(ownerUserId: string): Promise<void>;
}
