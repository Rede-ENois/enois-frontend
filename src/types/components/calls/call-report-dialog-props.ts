import type { CallParticipantData } from "@rede-enois/design-system/domain";

export type CallReportDialogProps = {
  callId: string;
  /** Pessoas na chamada: a captura local lê as faixas de vídeo vivas de cada uma. */
  participants: CallParticipantData[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultReportedUserId?: string | null;
};
