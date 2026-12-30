import type { PeerRole } from "./peer-role";
import type { PeerTransportConnection } from "./peer-transport-connection";

/** Fábrica de conexões P2P; `supported=false` quando o navegador não oferece transporte. */
export interface PeerTransportFactory {
  readonly supported: boolean;
  create(input: {
    remoteNodeId: string;
    sessionId: string;
    role: PeerRole;
  }): PeerTransportConnection;
}
