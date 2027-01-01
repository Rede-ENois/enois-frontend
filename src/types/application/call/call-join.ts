import type { CallIceServer } from "./call-ice-server";
import type { CallKind } from "./call-kind";
import type { CallModality } from "./call-modality";
import type { CallRosterEntry } from "./call-roster-entry";
import type { CallView } from "./call-view";

/** Parâmetros de entrada na chamada P2P; a mídia não passa pelo backend. */
export interface CallJoin {
  callId: string;
  kind: CallKind;
  modality: CallModality;
  /** UUID aleatório da sala; não carrega nome nem @ de ninguém. */
  roomId: string;
  /** Host lógico no momento do join (muda quando ele sai). */
  hostUserId: string | null;
  iceServers: CallIceServer[];
  signalPollIntervalMs: number;
  signalTtlSeconds: number;
  roster: CallRosterEntry[];
  call: CallView;
}
