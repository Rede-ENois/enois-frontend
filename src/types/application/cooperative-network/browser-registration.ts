import type { BrowserCapabilities } from "./browser-capabilities";
import type { BrowserCredential } from "./browser-credential";
import type { BrowserNodeLimits } from "./browser-node-limits";
import type { BrowserNodeStatus } from "./browser-node-status";
import type { BrowserPublicJwk } from "./browser-public-jwk";

/** Resposta do registro de um dispositivo BROWSER: a única vez em que a credencial sai em claro. */
export type BrowserRegistration = {
  nodeId: string;
  status: BrowserNodeStatus;
  keyThumbprint: string;
  publicKey: BrowserPublicJwk;
  credential: BrowserCredential;
  limits: BrowserNodeLimits;
  capabilities: Partial<BrowserCapabilities>;
  createdAt: string;
};
