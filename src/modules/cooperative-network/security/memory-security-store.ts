import type { BrowserSecurityState } from "@/types/application/cooperative-network/browser-security-state";
import type { BrowserSecurityStore } from "@/types/application/cooperative-network/browser-security-store";

/** Store em memória de estado de segurança para testes; não sobrevive a recarga de página. */
export class MemoryBrowserSecurityStore implements BrowserSecurityStore {
  private readonly records = new Map<string, BrowserSecurityState>();

  async load(ownerUserId: string): Promise<BrowserSecurityState | null> {
    return this.records.get(ownerUserId) ?? null;
  }

  async save(state: BrowserSecurityState): Promise<void> {
    this.records.set(state.updatedAt, state);
  }

  async clear(ownerUserId: string): Promise<void> {
    for (const key of this.records.keys()) {
      if (key.startsWith(ownerUserId)) this.records.delete(key);
    }
  }
}
