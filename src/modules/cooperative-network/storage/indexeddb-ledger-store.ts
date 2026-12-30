import type { BrowserStorageLedgerEntry } from "@/types/application/cooperative-network/browser-storage-ledger-entry";
import type { BrowserStorageLedgerStore } from "@/types/application/cooperative-network/browser-storage-ledger-store";

import {
  COOPERATIVE_DATABASE_STORES,
  indexedDbRequestResult,
  indexedDbTransactionDone,
  openCooperativeDatabase,
} from "./indexeddb";

function normalizedEntries(value: unknown): BrowserStorageLedgerEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: BrowserStorageLedgerEntry[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const entry = item as { manifest?: unknown; peers?: unknown };
    if (!entry.manifest || typeof entry.manifest !== "object") continue;
    if (!Array.isArray(entry.peers)) continue;
    entries.push({
      manifest: { ...(entry.manifest as BrowserStorageLedgerEntry["manifest"]) },
      peers: entry.peers.filter((peer): peer is string => typeof peer === "string"),
    });
  }
  return entries;
}

/** Ledger persistente (`storage-ledger`, banco v4) dos fragmentos próprios e suas réplicas. */
export class IndexedDbBrowserStorageLedgerStore implements BrowserStorageLedgerStore {
  async load(ownerUserId: string): Promise<BrowserStorageLedgerEntry[]> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageLedger, "readonly");
      const request = transaction
        .objectStore(COOPERATIVE_DATABASE_STORES.storageLedger)
        .get(ownerUserId);
      return normalizedEntries(await indexedDbRequestResult(request));
    } finally {
      db.close();
    }
  }

  async save(ownerUserId: string, entries: BrowserStorageLedgerEntry[]): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageLedger, "readwrite");
      transaction.objectStore(COOPERATIVE_DATABASE_STORES.storageLedger).put(entries, ownerUserId);
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }

  async clear(ownerUserId: string): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageLedger, "readwrite");
      transaction.objectStore(COOPERATIVE_DATABASE_STORES.storageLedger).delete(ownerUserId);
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }

  async clearAll(): Promise<void> {
    const db = await openCooperativeDatabase();
    try {
      const transaction = db.transaction(COOPERATIVE_DATABASE_STORES.storageLedger, "readwrite");
      transaction.objectStore(COOPERATIVE_DATABASE_STORES.storageLedger).clear();
      await indexedDbTransactionDone(transaction);
    } finally {
      db.close();
    }
  }
}
