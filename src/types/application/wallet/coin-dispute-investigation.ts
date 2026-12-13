/**
 * O retrato investigativo de UMA contestação (GET /admin/carteira/disputas/{id}).
 *
 * Só leitura e só fatos objetivos: `inconsistencies` são divergências entre registros, não
 * veredito. Valores em milésimos de faísca (a tela formata).
 */
export type CoinDisputeInvestigation = {
  id: string;
  state: "OPEN" | "INVESTIGATING" | "UPHELD" | "REJECTED";
  entryRef: string;
  amount: number;
  reason: string;
  description: string;
  createdAt: string;
  reviewNote?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  sender: InvestigationParty;
  receiver: InvestigationParty;
  transfer: InvestigationTransfer;
  report?: InvestigationReport | null;
  senderDisputes: InvestigationSummary[];
  receiverDisputes: InvestigationSummary[];
  reversal: InvestigationReversal;
  inconsistencies: string[];
};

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

export type InvestigationTransfer = {
  refId: string;
  senderAmount: number;
  receiverAmount: number;
  message?: string | null;
  fee: number;
  feeExempt: boolean;
  feeReturned: boolean;
  alreadyReversed: boolean;
  originalAt?: string | null;
};

export type InvestigationReport = {
  id: string;
  reason: string;
  status: string;
  createdAt: string;
};

export type InvestigationSummary = {
  id: string;
  state: "OPEN" | "INVESTIGATING" | "UPHELD" | "REJECTED";
  amount: number;
  reason: string;
  createdAt: string;
};

export type InvestigationReversal = {
  possible: boolean;
  amount: number;
  frozen: boolean;
  receiverBalance: number;
  receiverBalanceLedger: number;
  feeToReturn: number;
};
