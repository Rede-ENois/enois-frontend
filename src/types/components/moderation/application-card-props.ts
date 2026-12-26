import type { ModeratorApplicationView } from "@/types/application/moderation/moderator-application-view";

/** Um cartão de candidatura: o texto da pessoa, a nota e a decisão. */
export type ApplicationCardProps = {
  application: ModeratorApplicationView;
  note: string;
  deciding: boolean;
  onNote: (value: string) => void;
  onApprove: () => void;
  onReject: () => void;
};
