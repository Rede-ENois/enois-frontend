import type { BrowserCapabilities } from "./browser-capabilities";
import type { BrowserPublicJwk } from "./browser-public-jwk";

/**
 * Par BROWSER autorizado a participar do P2P, como o Control Plane o descreve em
 * `GET /network/browser-nodes/me/peers` (etapa F). Traz a chave pública para o handshake mútuo
 * conferir a assinatura do outro lado; nunca traz chave privada nem credencial.
 */
export type BrowserPeer = {
  nodeId: string;
  displayName: string | null;
  publicKey: BrowserPublicJwk;
  keyThumbprint: string;
  capabilities: Partial<BrowserCapabilities>;
  runtimeVersion: string | null;
  lastSeenAt: string | null;
};
