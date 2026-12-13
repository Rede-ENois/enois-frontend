/** O que o "procede" faria hoje com os saldos. */
export type InvestigationReversal = {
  possible: boolean;
  amount: number;
  frozen: boolean;
  receiverBalance: number;
  receiverBalanceLedger: number;
  feeToReturn: number;
};
