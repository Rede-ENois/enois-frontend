import type { CallParticipantConnection } from "@rede-enois/design-system/domain";

/** Uma conexão direta (mesh ou vizinho do anel) e o estado da negociação com aquela pessoa. */
export type CallEnginePeer = {
  userId: string;
  pc: RTCPeerConnection;
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  isSettingRemoteAnswerPending: boolean;
  negotiating: boolean;
  needsNegotiation: boolean;
  needsIceRestart: boolean;
  restarts: number;
  pendingCandidates: RTCIceCandidateInit[];
  channels: Set<RTCDataChannel>;
  remoteOwnersByMid: Record<string, string>;
  connection: CallParticipantConnection;
  restartTimer: ReturnType<typeof setTimeout> | null;
  closed: boolean;
};
