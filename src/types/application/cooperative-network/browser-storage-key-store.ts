/** Guarda a chave AES-GCM não exportável do dono para cifrar/decifrar seus fragmentos. */
export interface BrowserStorageKeyStore {
  getOrCreate(ownerUserId: string): Promise<CryptoKey>;
  clear(ownerUserId: string): Promise<void>;
  clearAll(): Promise<void>;
}
