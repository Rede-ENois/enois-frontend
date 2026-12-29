import type { BrowserPermissionScope } from "./browser-permission-scope";

/** Consumo único de permissão pelo dispositivo, resposta do endpoint público (etapa D). */
export type BrowserConsumedPermission = {
  permissionId: string;
  nodeId: string;
  scope: BrowserPermissionScope;
  generation: number;
  expiresAt: string;
  useNonce: string;
  usedAt: string;
  serverTime: string;
};
