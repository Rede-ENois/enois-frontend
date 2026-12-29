import type { BrowserExecutionLocks } from "@/types/application/cooperative-network/browser-execution-locks";

import {
  COOPERATIVE_DATABASE_STORES,
  indexedDbRequestResult,
  indexedDbTransactionDone,
  openCooperativeDatabase,
} from "../storage/indexeddb";

const LOCK_PREFIX = "enois-coop-lock-";

/**
 * Cria um mecanismo de locks entre abas. Tenta `navigator.locks` primeiro (Web Locks API) e,
 * se indisponível, usa um lease com TTL no IndexedDB (`execution-leases`). Se nenhum dos dois
 * estiver disponível, concede o lock por padrão (execução sem coordenação entre abas).
 */
export function createBrowserExecutionLocks(): BrowserExecutionLocks {
  const useWebLocks =
    typeof navigator !== "undefined" &&
    typeof (navigator as { locks?: LockManager }).locks?.request === "function";
  const hasIndexedDb = typeof globalThis.indexedDB !== "undefined";

  async function acquireIndexedDbLock(jobId: string, ttlMs: number): Promise<boolean> {
    if (!hasIndexedDb) return true;
    try {
      const db = await openCooperativeDatabase();
      try {
        const transaction = db.transaction(
          COOPERATIVE_DATABASE_STORES.executionLeases,
          "readwrite",
        );
        const store = transaction.objectStore(COOPERATIVE_DATABASE_STORES.executionLeases);
        const key = `${LOCK_PREFIX}${jobId}`;
        const existing = await indexedDbRequestResult<
          | {
              jobId: string;
              owner: string;
              expiresAt: number;
            }
          | undefined
        >(store.get(key));
        const now = Date.now();
        if (existing && existing.expiresAt > now) {
          return false; // lock detido por outra aba
        }
        const owner = crypto.randomUUID();
        store.put({ jobId, owner, expiresAt: now + ttlMs }, key);
        await indexedDbTransactionDone(transaction);
        return true;
      } finally {
        db.close();
      }
    } catch {
      // Se o IndexedDB falhar (bloqueado, indisponível), concede o lock para não travar a execução.
      return true;
    }
  }

  async function releaseIndexedDbLock(jobId: string): Promise<void> {
    if (!hasIndexedDb) return;
    try {
      const db = await openCooperativeDatabase();
      try {
        const transaction = db.transaction(
          COOPERATIVE_DATABASE_STORES.executionLeases,
          "readwrite",
        );
        transaction
          .objectStore(COOPERATIVE_DATABASE_STORES.executionLeases)
          .delete(`${LOCK_PREFIX}${jobId}`);
        await indexedDbTransactionDone(transaction);
      } finally {
        db.close();
      }
    } catch {
      // Falha ao liberar lease não é crítica.
    }
  }

  return {
    async acquire(jobId, ttlMs) {
      if (useWebLocks) {
        return new Promise<boolean>((resolve) => {
          void (navigator as { locks: LockManager }).locks.request(
            `${LOCK_PREFIX}${jobId}`,
            { ifAvailable: true, timeout: 0 } as unknown as LockOptions,
            (lock) => {
              resolve(lock !== null);
            },
          );
        });
      }
      return acquireIndexedDbLock(jobId, ttlMs);
    },
    async release(jobId) {
      if (useWebLocks) {
        return;
      }
      await releaseIndexedDbLock(jobId);
    },
  };
}
