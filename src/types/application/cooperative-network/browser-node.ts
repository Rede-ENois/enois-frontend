import type { BrowserCapabilities } from "./browser-capabilities";
import type { BrowserNodeLimits } from "./browser-node-limits";
import type { BrowserNodeStatus } from "./browser-node-status";

/** Dispositivo BROWSER como o dono o vê em `GET /network/browser-nodes`. */
export type BrowserNode = {
  id: string;
  displayName: string;
  status: BrowserNodeStatus;
  keyThumbprint: string;
  limits: BrowserNodeLimits;
  capabilities: Partial<BrowserCapabilities>;
  runtimeVersion: string | null;
  lastSeenAt: string | null;
  createdAt: string;
  credentialExpiresAt: string | null;
};
