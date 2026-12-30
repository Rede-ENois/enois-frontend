import type { BrowserStorageMessage } from "./browser-storage-message";

/** Envelope assinado do protocolo `enois-storage:v1` trocado no canal P2P `storage`. */
export type BrowserStorageEnvelope = {
  v: 1;
  protocol: "enois-storage:v1";
  body: BrowserStorageMessage;
  signature: string;
};
