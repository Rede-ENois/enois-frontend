import type { BrowserDiscoveryStore } from "@/types/application/cooperative-network/browser-discovery-store";
import type { DiscoveryStoreState } from "@/types/application/cooperative-network/discovery-store-state";

/** Store em memória para testes e para navegadores sem IndexedDB; não sobrevive a recarga. */
export class MemoryBrowserDiscoveryStore implements BrowserDiscoveryStore {
  private readonly records = new Map<string, DiscoveryStoreState>();

  async load(ownerUserId: string): Promise<DiscoveryStoreState | null> {
    const state = this.records.get(ownerUserId);
    if (!state) return null;
    return typeof structuredClone === "function"
      ? structuredClone(state)
      : (JSON.parse(JSON.stringify(state)) as DiscoveryStoreState);
  }

  async save(ownerUserId: string, state: DiscoveryStoreState): Promise<void> {
    this.records.set(
      ownerUserId,
      typeof structuredClone === "function"
        ? structuredClone(state)
        : (JSON.parse(JSON.stringify(state)) as DiscoveryStoreState),
    );
  }

  async clear(ownerUserId: string): Promise<void> {
    this.records.delete(ownerUserId);
  }
}
