import type { BrowserAdminAvailability } from "./browser-admin-availability";
import type { NetworkNodeStatus } from "./network-node-status";

/** Dispositivo BROWSER como `GET /admin/network/browsers` o devolve. */
export type BrowserAdminRow = {
  nodeId: string;
  displayName: string;
  ownerUserId: string;
  status: NetworkNodeStatus;
  availability: BrowserAdminAvailability;
  lastSeenAt: string | null;
  alive: boolean;
  runtimeVersion: string | null;
  region: string | null;
};
