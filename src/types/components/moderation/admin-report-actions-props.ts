import type { ModeratorPanelReportView } from "@/types/application/moderation/moderator-panel-report-view";
import type { AdminReportActionKind } from "@/types/components/moderation/admin-report-action-kind";

/** O que o container da fila entrega à faixa de administração de uma denúncia. */
export type AdminReportActionsProps = {
  report: ModeratorPanelReportView;
  pending: boolean;
  /** Executa a ação (remover post, avisar, punir agora, remover página) e avisa se deu certo. */
  onAction: (reportId: string, action: AdminReportActionKind) => Promise<boolean>;
};
