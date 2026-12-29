import type { BrowserDeviceIdentity } from "@/types/application/cooperative-network/browser-device-identity";
import type { BrowserIdentityStore } from "@/types/application/cooperative-network/browser-identity-store";

import {
  COOPERATIVE_DATABASE_STORES,
  indexedDbRequestResult,
  indexedDbTransactionDone,
  openCooperativeDatabase,
} from "../storage/indexeddb";

/**
 * Store padrão do runtime: IndexedDB com chave por conta dona. O `CryptoKey` não exportável é
 * clonado pelo próprio navegador dentro do registro — nunca vira JWK privado nem texto.
 */
export class IndexedDbBrowserIdentityStore implements BrowserIdentityStore {
  async load(ownerUserId: string): Promise<BrowserDeviceIdentity | null> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.identity, "readonly");
      const request = transaction
        .objectStore(COOPERATIVE_DATABASE_STORES.identity)
        .get(ownerUserId) as IDBRequest<BrowserDeviceIdentity | undefined>;
      const record = await indexedDbRequestResult(request);
      return record ?? null;
    } finally {
      db.close();
    }
  }

  async save(identity: BrowserDeviceIdentity): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.identity, "readwrite");
      transaction
        .objectStore(COOPERATIVE_DATABASE_STORES.identity)
        .put(identity, identity.ownerUserId);
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }

  async clear(ownerUserId: string): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.identity, "readwrite");
      transaction.objectStore(COOPERATIVE_DATABASE_STORES.identity).delete(ownerUserId);
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }
}
