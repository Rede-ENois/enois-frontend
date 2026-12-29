import type { BrowserDeviceIdentity } from "@/types/application/cooperative-network/browser-device-identity";
import type { BrowserIdentityStore } from "@/types/application/cooperative-network/browser-identity-store";

/** Store em memória para testes do runtime; não sobrevive a recarga de página. */
export class MemoryBrowserIdentityStore implements BrowserIdentityStore {
  private readonly records = new Map<string, BrowserDeviceIdentity>();

  async load(ownerUserId: string): Promise<BrowserDeviceIdentity | null> {
    return this.records.get(ownerUserId) ?? null;
  }

  async save(identity: BrowserDeviceIdentity): Promise<void> {
    this.records.set(identity.ownerUserId, identity);
  }

  async clear(ownerUserId: string): Promise<void> {
    this.records.delete(ownerUserId);
  }
}
