import type { CallRosterEntry } from "./call-roster-entry";

/** Roster atual e host lógico calculado pelo servidor. */
export type CallRoster = {
  callId: string;
  hostUserId: string | null;
  participants: CallRosterEntry[];
};
