/** A transferência contestada, como está no ledger. */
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
