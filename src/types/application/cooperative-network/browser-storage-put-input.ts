/** Entrada para armazenar um fragmento cifrado e replicá-lo para pares conectados. */
export type BrowserStoragePutInput = {
  data: Uint8Array;
  ttlMs: number;
  targetPeers?: string[];
  replicas?: number;
};
