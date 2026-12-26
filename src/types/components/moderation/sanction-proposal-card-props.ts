import type { SanctionProposalView } from "@/types/application/moderation/sanction-proposal-view";

/** O que o cartão de uma proposta de punição precisa para votar ou cancelar. */
export type SanctionProposalCardProps = {
  proposal: SanctionProposalView;
  canVote: boolean;
  canCancel: boolean;
  voting: boolean;
  cancelling: boolean;
  onVote: (decision: "APPROVE" | "REJECT", note: string) => void;
  onCancel: () => void;
};
