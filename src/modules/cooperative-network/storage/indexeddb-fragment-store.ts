import type { BrowserFragmentStore } from "@/types/application/cooperative-network/browser-fragment-store";
import type { BrowserStorageManifest } from "@/types/application/cooperative-network/browser-storage-manifest";
import type { BrowserStoredFragment } from "@/types/application/cooperative-network/browser-stored-fragment";

import {
  COOPERATIVE_DATABASE_STORES,
  indexedDbRequestResult,
  indexedDbTransactionDone,
  openCooperativeDatabase,
} from "./indexeddb";

function recordKey(ownerNodeId: string, fragmentId: string): string {
  return `${ownerNodeId}\n${fragmentId}`;
}

function asStoredRecord(
  value: unknown,
): { ownerNodeId: string; fragment: BrowserStoredFragment } | null {
  if (!value || typeof value !== "object") return null;
  const record = value as { ownerNodeId?: unknown; fragment?: unknown };
  if (typeof record.ownerNodeId !== "string" || !record.fragment) return null;
  const fragment = record.fragment as BrowserStoredFragment;
  if (
    !fragment.manifest ||
    typeof fragment.manifest.fragmentId !== "string" ||
    typeof fragment.ciphertextBase64Url !== "string"
  ) {
    return null;
  }
  return { ownerNodeId: record.ownerNodeId, fragment };
}

function cloneFragment(fragment: BrowserStoredFragment): BrowserStoredFragment {
  return { manifest: { ...fragment.manifest }, ciphertextBase64Url: fragment.ciphertextBase64Url };
}

/**
 * Backend IndexedDB dos fragmentos cooperativos (store `storage-fragments` do banco versão 4).
 * Um registro por `(ownerNodeId, fragmentId)`, mantendo o ciphertext opaco e o manifesto ao lado.
 */
export class IndexedDbBrowserFragmentStore implements BrowserFragmentStore {
  async put(ownerNodeId: string, fragment: BrowserStoredFragment): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageFragments, "readwrite");
      transaction
        .objectStore(COOPERATIVE_DATABASE_STORES.storageFragments)
        .put(
          { ownerNodeId, fragment: cloneFragment(fragment) },
          recordKey(ownerNodeId, fragment.manifest.fragmentId),
        );
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }

  async get(ownerNodeId: string, fragmentId: string): Promise<BrowserStoredFragment | null> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageFragments, "readonly");
      const request = transaction
        .objectStore(COOPERATIVE_DATABASE_STORES.storageFragments)
        .get(recordKey(ownerNodeId, fragmentId));
      const stored = asStoredRecord(await indexedDbRequestResult(request));
      return stored && stored.ownerNodeId === ownerNodeId ? cloneFragment(stored.fragment) : null;
    } finally {
      db.close();
    }
  }

  async delete(ownerNodeId: string, fragmentId: string): Promise<boolean> {
    const key = recordKey(ownerNodeId, fragmentId);
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageFragments, "readwrite");
      const store = transaction.objectStore(COOPERATIVE_DATABASE_STORES.storageFragments);
      const existing = await indexedDbRequestResult(store.get(key));
      if (!existing) {
        await indexedDbTransactionDone(transaction);
        return false;
      }
      store.delete(key);
      await indexedDbTransactionDone(transaction);
      return true;
    } finally {
      db.close();
    }
  }

  async list(ownerNodeId: string): Promise<BrowserStorageManifest[]> {
    const records = await this.records();
    return records
      .filter((record) => record.ownerNodeId === ownerNodeId)
      .map((record) => ({ ...record.fragment.manifest }));
  }

  async count(): Promise<number> {
    return (await this.records()).length;
  }

  async totalBytes(): Promise<number> {
    let total = 0;
    for (const record of await this.records()) {
      total += record.fragment.manifest.byteLength;
    }
    return total;
  }

  async sweepExpired(nowMs: number): Promise<number> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageFragments, "readwrite");
      const store = transaction.objectStore(COOPERATIVE_DATABASE_STORES.storageFragments);
      const [values, keys] = await Promise.all([
        indexedDbRequestResult(store.getAll()),
        indexedDbRequestResult(store.getAllKeys()),
      ]);
      let removed = 0;
      values.forEach((value, index) => {
        const record = asStoredRecord(value);
        if (record && record.fragment.manifest.expiresAt <= nowMs) {
          store.delete(keys[index]);
          removed += 1;
        }
      });
      await indexedDbTransactionDone(transaction);
      return removed;
    } finally {
      db.close();
    }
  }

  async clearOwner(ownerNodeId: string): Promise<void> {
    await this.deleteWhere((record) => record.ownerNodeId === ownerNodeId);
  }

  async clearAll(): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageFragments, "readwrite");
      transaction.objectStore(COOPERATIVE_DATABASE_STORES.storageFragments).clear();
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }

  private async records(): Promise<
    Array<{ ownerNodeId: string; fragment: BrowserStoredFragment }>
  > {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageFragments, "readonly");
      const values = await indexedDbRequestResult(
        transaction.objectStore(COOPERATIVE_DATABASE_STORES.storageFragments).getAll(),
      );
      const records: Array<{ ownerNodeId: string; fragment: BrowserStoredFragment }> = [];
      for (const value of values) {
        const record = asStoredRecord(value);
        if (record) records.push(record);
      }
      return records;
    } finally {
      db.close();
    }
  }

  private async deleteWhere(
    predicate: (record: { ownerNodeId: string; fragment: BrowserStoredFragment }) => boolean,
  ): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageFragments, "readwrite");
      const store = transaction.objectStore(COOPERATIVE_DATABASE_STORES.storageFragments);
      const [values, keys] = await Promise.all([
        indexedDbRequestResult(store.getAll()),
        indexedDbRequestResult(store.getAllKeys()),
      ]);
      values.forEach((value, index) => {
        const record = asStoredRecord(value);
        if (record && predicate(record)) store.delete(keys[index]);
      });
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }
}
