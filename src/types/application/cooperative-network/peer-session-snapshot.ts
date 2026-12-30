import type { PeerPath } from "./peer-path";
import type { PeerSessionState } from "./peer-session-state";

/** Resumo de uma sessão P2P para UI e testes; nunca carrega payload nem chave. */
export type PeerSessionSnapshot = {
  peerNodeId: string;
  displayName: string | null;
  state: PeerSessionState;
  path: PeerPath;
  reconnects: number;
  sentMessages: number;
  receivedMessages: number;
  lastErrorCode: string | null;
};
