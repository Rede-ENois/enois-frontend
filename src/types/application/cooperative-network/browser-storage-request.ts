import type { BrowserStorageManifest } from "./browser-storage-manifest";

/** Campos de uma requisição de armazenamento antes de ganhar envelope assinado. */
export type BrowserStorageRequest = {
  type: "PUT" | "GET" | "DELETE" | "INVENTORY";
  fragmentId: string | null;
  manifest: BrowserStorageManifest | null;
  ciphertextBase64Url: string | null;
};
