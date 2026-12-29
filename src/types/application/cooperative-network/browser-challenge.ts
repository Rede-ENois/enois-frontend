import type { BrowserChallengePurpose } from "./browser-challenge-purpose";

/** Desafio de uso único emitido pelo Control Plane; `payload` é o texto exato a assinar. */
export type BrowserChallenge = {
  challengeId: string;
  purpose: BrowserChallengePurpose;
  nonce: string;
  nodeId: string | null;
  keyThumbprint: string;
  expiresAt: string;
  payload: string;
};
