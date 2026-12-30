/** Estado observável de uma sessão P2P com um par. */
export type PeerSessionState =
  | "signaling"
  | "connecting"
  | "handshaking"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "failed"
  | "closed";
