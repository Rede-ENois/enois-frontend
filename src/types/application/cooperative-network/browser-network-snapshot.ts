import type { BrowserPeer } from "./browser-peer";
import type { PeerSessionSnapshot } from "./peer-session-snapshot";

/**
 * Estado observável da camada P2P do Browser Node (etapa F). `directMessages` e `relayMessages`
 * contam quadros de aplicação enviados por este dispositivo segundo o caminho ativo no envio.
 */
export type BrowserNetworkSnapshot = {
  supported: boolean;
  active: boolean;
  state: "unsupported" | "inactive" | "idle" | "discovering" | "connecting" | "error";
  discovered: BrowserPeer[];
  peers: PeerSessionSnapshot[];
  directMessages: number;
  relayMessages: number;
  lastErrorCode: string | null;
};
