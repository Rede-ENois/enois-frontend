import type { DiscoveryStoreState } from "./discovery-store-state";

/** Persistência local do log de descoberta e das âncoras de confiança (memória ou IndexedDB). */
export interface BrowserDiscoveryStore {
  load(ownerUserId: string): Promise<DiscoveryStoreState | null>;
  save(ownerUserId: string, state: DiscoveryStoreState): Promise<void>;
  clear(ownerUserId: string): Promise<void>;
}
