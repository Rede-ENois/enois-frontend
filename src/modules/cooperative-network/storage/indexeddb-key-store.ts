import type { BrowserStorageKeyStore } from "@/types/application/cooperative-network/browser-storage-key-store";

import { generateStorageKey } from "./fragment-crypto";
import {
  COOPERATIVE_DATABASE_STORES,
  indexedDbRequestResult,
  indexedDbTransactionDone,
  openCooperativeDatabase,
} from "./indexeddb";

/**
 * Guarda a chave AES-GCM não exportável do dono no IndexedDB (store `storage-keys`). O
 * `CryptoKey` é clonado pelo navegador sem virar bytes; recarregar a aba reusa a mesma chave.
 */
export class IndexedDbBrowserStorageKeyStore implements BrowserStorageKeyStore {
  async getOrCreate(ownerUserId: string): Promise<CryptoKey> {
    const existing = await this.read(ownerUserId);
    if (existing) return existing;
    const key = await generateStorageKey();
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageKeys, "readwrite");
      transaction.objectStore(COOPERATIVE_DATABASE_STORES.storageKeys).put(key, ownerUserId);
      await indexedDbTransactionDone(transaction);
      return key;
    } finally {
      db.close();
    }
  }

  async clear(ownerUserId: string): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageKeys, "readwrite");
      transaction.objectStore(COOPERATIVE_DATABASE_STORES.storageKeys).delete(ownerUserId);
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }

  async clearAll(): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageKeys, "readwrite");
      transaction.objectStore(COOPERATIVE_DATABASE_STORES.storageKeys).clear();
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }

  private async read(ownerUserId: string): Promise<CryptoKey | null> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageKeys, "readonly");
      const request = transaction
        .objectStore(COOPERATIVE_DATABASE_STORES.storageKeys)
        .get(ownerUserId);
      const value = (await indexedDbRequestResult(request)) as { type?: unknown } | null;
      if (!value || value.type !== "secret") return null;
      return value as unknown as CryptoKey;
    } finally {
      db.close();
    }
  }
}
