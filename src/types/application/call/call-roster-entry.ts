/** Pessoa presente na chamada segundo o servidor (roster autoritativo da sala). */
export type CallRosterEntry = {
  userId: string;
  displayName: string;
  host: boolean;
  initiator: boolean;
  joinedAt: string;
};
