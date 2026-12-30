import type { BrowserStorageManifest } from "./browser-storage-manifest";
import type { BrowserStoredFragment } from "./browser-stored-fragment";

/**
 * Porta de persistência local de fragmentos cooperativos cifrados (IndexedDB ou OPFS conforme
 * capability; memória em testes). O dono lógico é o `ownerNodeId` que enviou o fragmento.
 */
export interface BrowserFragmentStore {
  put(ownerNodeId: string, fragment: BrowserStoredFragment): Promise<void>;
  get(ownerNodeId: string, fragmentId: string): Promise<BrowserStoredFragment | null>;
  delete(ownerNodeId: string, fragmentId: string): Promise<boolean>;
  list(ownerNodeId: string): Promise<BrowserStorageManifest[]>;
  count(): Promise<number>;
  totalBytes(): Promise<number>;
  sweepExpired(nowMs: number): Promise<number>;
  clearOwner(ownerNodeId: string): Promise<void>;
  clearAll(): Promise<void>;
}
