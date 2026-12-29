import type { BrowserCapabilities } from "./browser-capabilities";
import type { BrowserExecutionSnapshot } from "./browser-execution-snapshot";
import type { BrowserNodeLimits } from "./browser-node-limits";
import type { BrowserNodeStatus } from "./browser-node-status";
import type { BrowserRuntimePhase } from "./browser-runtime-phase";

/** Estado observável pelo restante do app; a UI só lê, nunca decide o ciclo de vida. */
export type BrowserRuntimeSnapshot = {
  phase: BrowserRuntimePhase;
  ownerUserId: string | null;
  nodeId: string | null;
  thumbprint: string | null;
  displayName: string | null;
  credentialExpiresAt: string | null;
  lastHeartbeatAt: string | null;
  limits: BrowserNodeLimits | null;
  capabilities: BrowserCapabilities | null;
  serverStatus: BrowserNodeStatus | null;
  errorCode: string | null;
  execution: BrowserExecutionSnapshot;
};
