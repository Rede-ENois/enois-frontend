import type { ModeratorMeView } from "@/types/application/moderation/moderator-me-view";

/** Props da vista de candidatura a moderador (quem ainda não tem papel). */
export type ModeratorApplicationViewProps = {
  me: ModeratorMeView;
  application: ModeratorMeView["application"];
  pending: boolean;
  rejected: boolean;
  revoked: boolean;
  showForm: boolean;
  motivation: string;
  experience: string;
  availability: string;
  applying: boolean;
  onMotivation: (value: string) => void;
  onExperience: (value: string) => void;
  onAvailability: (value: string) => void;
  onSubmit: () => void;
};
