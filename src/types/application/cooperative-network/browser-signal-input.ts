import type { BrowserSignalKind } from "./browser-signal-kind";

/** Pedido de envio de sinal para outro dispositivo BROWSER autorizado. */
export type BrowserSignalInput = {
  toNodeId: string;
  sessionId: string;
  kind: BrowserSignalKind;
  payload: string;
};
