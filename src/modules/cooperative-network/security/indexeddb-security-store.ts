import type { BrowserSecurityState } from "@/types/application/cooperative-network/browser-security-state";
import type { BrowserSecurityStore } from "@/types/application/cooperative-network/browser-security-store";

import {
  COOPERATIVE_DATABASE_STORES,
  indexedDbRequestResult,
  indexedDbTransactionDone,
  openCooperativeDatabase,
} from "../storage/indexeddb";

/**
 * Store padrão de estado de segurança: IndexedDB, chaveada pela conta dona.
 * Persiste a maior geração por escopo para bloquear rollback entre abas.
 */
export class IndexedDbBrowserSecurityStore implements BrowserSecurityStore {
  async load(ownerUserId: string): Promise<BrowserSecurityState | null> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.security, "readonly");
      const request = transaction
        .objectStore(COOPERATIVE_DATABASE_STORES.security)
        .get(ownerUserId) as IDBRequest<BrowserSecurityState | undefined>;
      const record = await indexedDbRequestResult(request);
      return record ?? null;
    } finally {
      db.close();
    }
  }

  async save(state: BrowserSecurityState): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.security, "readwrite");
      transaction.objectStore(COOPERATIVE_DATABASE_STORES.security).put(state, state.updatedAt);
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }

  async clear(ownerUserId: string): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.security, "readwrite");
      transaction.objectStore(COOPERATIVE_DATABASE_STORES.security).delete(ownerUserId);
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }
}
