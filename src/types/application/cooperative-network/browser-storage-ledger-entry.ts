import type { BrowserStorageManifest } from "./browser-storage-manifest";

/** Registro local de um fragmento próprio e os pares que confirmaram guardá-lo. */
export type BrowserStorageLedgerEntry = {
  manifest: BrowserStorageManifest;
  peers: string[];
};
