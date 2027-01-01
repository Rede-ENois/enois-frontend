/** Candidato ICE que viaja no payload do sinal `ICE`. */
export type CallIcePayload = {
  candidate: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
};
