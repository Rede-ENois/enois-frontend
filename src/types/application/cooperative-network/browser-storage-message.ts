import type { BrowserStorageManifest } from "./browser-storage-manifest";

/** Mensagem normalizada do protocolo assinado `enois-storage:v1` (canal `storage`). */
export type BrowserStorageMessage = {
  type: "PUT" | "ACK" | "GET" | "DATA" | "DELETE" | "DELETE_ACK" | "INVENTORY" | "INVENTORY_RESULT";
  requestId: string;
  fromNodeId: string;
  toNodeId: string;
  issuedAt: number;
  expiresAt: number;
  fragmentId: string | null;
  manifest: BrowserStorageManifest | null;
  ciphertextBase64Url: string | null;
  status: "STORED" | "FAILED" | "OK" | "RELEASED" | null;
  errorCode: string | null;
  fragments: BrowserStorageManifest[] | null;
};
