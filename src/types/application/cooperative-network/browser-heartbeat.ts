import type { BrowserCapabilities } from "./browser-capabilities";
import type { BrowserNodeLimits } from "./browser-node-limits";
import type { BrowserNodeStatus } from "./browser-node-status";

/** Resposta do heartbeat autenticado pela credencial bearer curta do dispositivo. */
export type BrowserHeartbeat = {
  nodeId: string;
  status: BrowserNodeStatus;
  serverTime: string;
  limits: BrowserNodeLimits;
  capabilities: Partial<BrowserCapabilities>;
  runtimeVersion: string | null;
  lastSeenAt: string | null;
};
