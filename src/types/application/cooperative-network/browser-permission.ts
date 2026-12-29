import type { BrowserPermissionRevokedReason } from "./browser-permission-revoked-reason";
import type { BrowserPermissionScope } from "./browser-permission-scope";

/** Permissão temporária do nó BROWSER, conforme devolvida pelo Control Plane (etapa D). */
export type BrowserPermission = {
  id: string;
  nodeId: string;
  scope: BrowserPermissionScope;
  generation: number;
  status: "ACTIVE" | "SUPERSEDED" | "REVOKED" | "EXPIRED";
  expiresAt: string | null;
  createdAt: string | null;
  revokedAt: string | null;
  revokedBy: string | null;
  revokedReason: BrowserPermissionRevokedReason | null;
};
