import type { BrowserCapabilities } from "./browser-capabilities";
import type { BrowserContinuitySnapshot } from "./browser-continuity-snapshot";
import type { BrowserDiscoverySnapshot } from "./browser-discovery-snapshot";
import type { BrowserExecutionSnapshot } from "./browser-execution-snapshot";
import type { BrowserNetworkSnapshot } from "./browser-network-snapshot";
import type { BrowserNodeLimits } from "./browser-node-limits";
import type { BrowserNodeStatus } from "./browser-node-status";
import type { BrowserPermission } from "./browser-permission";
import type { BrowserPermissionScope } from "./browser-permission-scope";
import type { BrowserRemoteSnapshot } from "./browser-remote-snapshot";
import type { BrowserRuntimePhase } from "./browser-runtime-phase";
import type { BrowserStorageSnapshot } from "./browser-storage-snapshot";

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
  security: {
    permissions: BrowserPermission[];
    lastGenerationByScope: Record<string, number>;
  } | null;
  execution: BrowserExecutionSnapshot;
  network: BrowserNetworkSnapshot;
  storage: BrowserStorageSnapshot;
  remote: BrowserRemoteSnapshot;
  discovery: BrowserDiscoverySnapshot;
  continuity: BrowserContinuitySnapshot;
};
