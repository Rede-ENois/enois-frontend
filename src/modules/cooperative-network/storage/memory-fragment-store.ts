import type { BrowserFragmentStore } from "@/types/application/cooperative-network/browser-fragment-store";
import type { BrowserStorageManifest } from "@/types/application/cooperative-network/browser-storage-manifest";
import type { BrowserStoredFragment } from "@/types/application/cooperative-network/browser-stored-fragment";

function cloneFragment(fragment: BrowserStoredFragment): BrowserStoredFragment {
  return { manifest: { ...fragment.manifest }, ciphertextBase64Url: fragment.ciphertextBase64Url };
}

/** Store em memória de fragmentos cooperativos para testes; espelha a porta do store persistente. */
export class MemoryBrowserFragmentStore implements BrowserFragmentStore {
  private readonly records = new Map<string, Map<string, BrowserStoredFragment>>();

  async put(ownerNodeId: string, fragment: BrowserStoredFragment): Promise<void> {
    const owner = this.records.get(ownerNodeId) ?? new Map<string, BrowserStoredFragment>();
    owner.set(fragment.manifest.fragmentId, cloneFragment(fragment));
    this.records.set(ownerNodeId, owner);
  }

  async get(ownerNodeId: string, fragmentId: string): Promise<BrowserStoredFragment | null> {
    const stored = this.records.get(ownerNodeId)?.get(fragmentId);
    return stored ? cloneFragment(stored) : null;
  }

  async delete(ownerNodeId: string, fragmentId: string): Promise<boolean> {
    const owner = this.records.get(ownerNodeId);
    if (!owner) return false;
    const removed = owner.delete(fragmentId);
    if (owner.size === 0) this.records.delete(ownerNodeId);
    return removed;
  }

  async list(ownerNodeId: string): Promise<BrowserStorageManifest[]> {
    const owner = this.records.get(ownerNodeId);
    if (!owner) return [];
    return [...owner.values()].map((stored) => ({ ...stored.manifest }));
  }

  async count(): Promise<number> {
    let count = 0;
    for (const owner of this.records.values()) count += owner.size;
    return count;
  }

  async totalBytes(): Promise<number> {
    let total = 0;
    for (const owner of this.records.values()) {
      for (const stored of owner.values()) total += stored.manifest.byteLength;
    }
    return total;
  }

  async sweepExpired(nowMs: number): Promise<number> {
    let removed = 0;
    for (const [ownerNodeId, owner] of this.records) {
      for (const [fragmentId, stored] of owner) {
        if (stored.manifest.expiresAt <= nowMs) {
          owner.delete(fragmentId);
          removed += 1;
        }
      }
      if (owner.size === 0) this.records.delete(ownerNodeId);
    }
    return removed;
  }

  async clearOwner(ownerNodeId: string): Promise<void> {
    this.records.delete(ownerNodeId);
  }

  async clearAll(): Promise<void> {
    this.records.clear();
  }

  /** Acesso só de teste para simular corrupção/evicção no backend local. */
  corruptForTests(
    ownerNodeId: string,
    fragmentId: string,
    mutation: (fragment: BrowserStoredFragment) => void,
  ): void {
    const stored = this.records.get(ownerNodeId)?.get(fragmentId);
    if (!stored) throw new Error("Fragmento inexistente para corromper.");
    mutation(stored);
  }
}

/** Store em memória da chave AES-GCM do dono (testes e fallback sem IndexedDB). */
export class MemoryBrowserStorageKeyStore {
  private readonly keys = new Map<string, CryptoKey>();

  async getOrCreate(ownerUserId: string): Promise<CryptoKey> {
    const existing = this.keys.get(ownerUserId);
    if (existing) return existing;
    const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
      "encrypt",
      "decrypt",
    ]);
    this.keys.set(ownerUserId, key);
    return key;
  }

  async clear(ownerUserId: string): Promise<void> {
    this.keys.delete(ownerUserId);
  }

  async clearAll(): Promise<void> {
    this.keys.clear();
  }
}
