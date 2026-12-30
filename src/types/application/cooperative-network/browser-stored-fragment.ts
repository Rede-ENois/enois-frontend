import type { BrowserStorageManifest } from "./browser-storage-manifest";

/** Fragmento cifrado persistido por um par: manifesto + ciphertext base64url canônico. */
export type BrowserStoredFragment = {
  manifest: BrowserStorageManifest;
  ciphertextBase64Url: string;
};
