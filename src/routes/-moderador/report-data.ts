import type { ModeratorPanelReportView } from "@/types/application/moderation/moderator-panel-report-view";
import type { ModerationReportData } from "@rede-enois/design-system/domain";

import { dataHora } from "@/lib/date/format";

/**
 * Traduz a linha da fila (`/moderation/reports`) para o formato do cartão do design system.
 *
 * O `canPenalize` sai daqui porque o cartão só mostra "Punir agora" quando o backend pode
 * aplicar a punição: página empresarial é removida pela ação própria, e alvo sem autor claro
 * (perfil, vaga) não tem conta para restringir — o servidor responde `CANNOT_PENALIZE`.
 */
export function toModerationReportData(report: ModeratorPanelReportView): ModerationReportData {
  return {
    reportId: report.reportId,
    reason: report.reason,
    targetType: report.targetType,
    reporter: report.reporter,
    author: report.author,
    canPenalize: report.targetType !== "COMPANY" && report.authorId !== null,
    content: report.content,
    description: report.description,
    createdAtLabel: dataHora(report.createdAt),
    punishVotes: report.punishVotes,
    dismissVotes: report.dismissVotes,
    quorum: report.quorum,
    myVote: report.myVote,
    reviewHref: `/moderacao/${report.reportId}`,
  };
}
