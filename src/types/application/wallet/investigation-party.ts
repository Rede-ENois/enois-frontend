/** Um lado da contestação: o que o admin precisa saber de quem mandou e de quem recebeu. */
export type InvestigationParty = {
  id: string;
  username?: string | null;
  name?: string | null;
  restricted: boolean;
  hasWallet: boolean;
  balanceSnapshot: number;
  balanceLedger: number;
  activeSanctions: number;
  contestationsOpened: number;
  contestationsReceived: number;
  contestationsUpheld: number;
  contestationsRejected: number;
  contestationsPending: number;
};
