import type { BrowserSignalKind } from "./browser-signal-kind";

/** Sinal de sinalização como o Control Plane devolve na caixa do destinatário. */
export type BrowserSignal = {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  sessionId: string;
  kind: BrowserSignalKind;
  payload: string;
  createdAt: string;
  expiresAt: string;
};
