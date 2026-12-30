import type { BrowserStorageManifest } from "./browser-storage-manifest";
import type { BrowserStorageMessage } from "./browser-storage-message";

/** Resposta normalizada devolvida pelo tratador local antes de ser assinada pelo transporte. */
export type BrowserStorageResponse = Pick<
  BrowserStorageMessage,
  "type" | "status" | "fragmentId" | "manifest" | "ciphertextBase64Url" | "errorCode" | "fragments"
>;
