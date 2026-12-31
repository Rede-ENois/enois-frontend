import type { BrowserStorageLedgerEntry } from "@/types/application/cooperative-network/browser-storage-ledger-entry";
import type { BrowserStorageLedgerStore } from "@/types/application/cooperative-network/browser-storage-ledger-store";

function cloneEntry(entry: BrowserStorageLedgerEntry): BrowserStorageLedgerEntry {
  return { manifest: { ...entry.manifest }, peers: [...entry.peers] };
}

/** Ledger em memória de fragmentos próprios (testes); persiste em IndexedDB em produção. */
export class MemoryBrowserStorageLedgerStore implements BrowserStorageLedgerStore {
  private readonly records = new Map<string, BrowserStorageLedgerEntry[]>();

  async load(ownerUserId: string): Promise<BrowserStorageLedgerEntry[]> {
    return (this.records.get(ownerUserId) ?? []).map(cloneEntry);
  }

  async save(ownerUserId: string, entries: BrowserStorageLedgerEntry[]): Promise<void> {
    this.records.set(ownerUserId, entries.map(cloneEntry));
  }

  async clear(ownerUserId: string): Promise<void> {
    this.records.delete(ownerUserId);
  }

  async clearAll(): Promise<void> {
    this.records.clear();
  }
}
