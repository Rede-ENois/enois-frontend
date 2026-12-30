import type { BrowserStorageManifest } from "./browser-storage-manifest";

/** Resultado de armazenar um fragmento: manifesto local, réplicas confirmadas e pares que falharam. */
export type BrowserStorageStoreResult = {
  manifest: BrowserStorageManifest;
  replicatedTo: string[];
  failedPeers: string[];
};
