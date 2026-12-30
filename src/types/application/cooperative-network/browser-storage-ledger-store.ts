import type { BrowserStorageLedgerEntry } from "./browser-storage-ledger-entry";

/** Persistência do ledger local de fragmentos desejados (reconciliação após recarga). */
export interface BrowserStorageLedgerStore {
  load(ownerUserId: string): Promise<BrowserStorageLedgerEntry[]>;
  save(ownerUserId: string, entries: BrowserStorageLedgerEntry[]): Promise<void>;
  clear(ownerUserId: string): Promise<void>;
  clearAll(): Promise<void>;
}
