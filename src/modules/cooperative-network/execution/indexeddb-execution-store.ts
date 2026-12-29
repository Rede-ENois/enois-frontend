import type { BrowserExecutionJob } from "@/types/application/cooperative-network/browser-execution-job";
import type { BrowserExecutionStore } from "@/types/application/cooperative-network/browser-execution-store";

import {
  COOPERATIVE_DATABASE_STORES,
  indexedDbTransactionDone,
  openCooperativeDatabase,
} from "../storage/indexeddb";

function storedJobs(value: unknown): BrowserExecutionJob[] {
  return Array.isArray(value) ? (value as BrowserExecutionJob[]) : [];
}

/**
 * Fila local persistida no IndexedDB (`execution-jobs`), um registro por conta dona com a lista
 * de jobs. Jobs não terminais sobrevivem a recarga/suspensão; os terminais ficam para idempotência
 * e contagem até a poda do executor. O executor revalida todo registro ao carregar.
 */
export class IndexedDbBrowserExecutionStore implements BrowserExecutionStore {
  async list(ownerUserId: string): Promise<BrowserExecutionJob[]> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.execution, "readonly");
      const request = transaction
        .objectStore(COOPERATIVE_DATABASE_STORES.execution)
        .get(ownerUserId);
      const result = await new Promise<unknown>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error("Falha ao ler a fila local."));
      });
      return storedJobs(result);
    } finally {
      db.close();
    }
  }

  async save(job: BrowserExecutionJob): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.execution, "readwrite");
      const store = transaction.objectStore(COOPERATIVE_DATABASE_STORES.execution);
      const request = store.get(job.ownerUserId);
      request.onsuccess = () => {
        const current = storedJobs(request.result);
        const next = current.some((item) => item.jobId === job.jobId)
          ? current.map((item) => (item.jobId === job.jobId ? job : item))
          : [...current, job];
        store.put(next, job.ownerUserId);
      };
      request.onerror = () => transaction.abort();
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }

  async delete(ownerUserId: string, jobId: string): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.execution, "readwrite");
      const store = transaction.objectStore(COOPERATIVE_DATABASE_STORES.execution);
      const request = store.get(ownerUserId);
      request.onsuccess = () => {
        store.put(
          storedJobs(request.result).filter((item) => item.jobId !== jobId),
          ownerUserId,
        );
      };
      request.onerror = () => transaction.abort();
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }

  async clear(ownerUserId: string): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.execution, "readwrite");
      transaction.objectStore(COOPERATIVE_DATABASE_STORES.execution).delete(ownerUserId);
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }
}
