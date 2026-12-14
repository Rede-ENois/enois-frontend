import { texts } from "@/texts";
import type { ModeratorPanelReportView } from "@/types/application/moderation/moderator-panel-report-view";
import type { ModeratorVoteBlockedReason } from "@/types/application/moderation/moderator-vote-blocked-reason";

import type { ApiError } from "@/lib/api-client";

/**
 * Quando e por que os botões de voto da fila ficam desligados, num lugar só: a regra vem do back
 * (`voteBlockedReason` em cada denúncia) e o erro do voto reusa o mesmo código, então o motivo
 * aparece igual antes e depois do clique.
 */
export function voteBlockedMessage(reason: ModeratorVoteBlockedReason | null): string | null {
  // Os textos vivem em `texts.errors.apiMessages` porque o mesmo código chega como erro do voto.
  return reason ? texts.errors.apiMessages[reason] : null;
}

/** O motivo no item da fila: o do back, ou o do erro de voto que já foi disparado. */
export function reportVoteBlockedMessage(
  report: ModeratorPanelReportView,
  failedVote?: { reportId: string; reason: ModeratorVoteBlockedReason | null },
): string | null {
  return (
    voteBlockedMessage(report.voteBlockedReason) ??
    (failedVote?.reportId === report.reportId ? voteBlockedMessage(failedVote.reason) : null)
  );
}

/**
 * O código de recusa do back, ou `null` quando o erro não diz qual regra barrou. O painel usa isso
 * para explicar na própria linha; um erro sem código (rede, 500) cai no aviso genérico.
 */
export function voteFailureReason(error: unknown): ModeratorVoteBlockedReason | null {
  const code = (error as Pick<ApiError, "code"> | null | undefined)?.code;
  if (code === "REPORT_IS_YOURS" || code === "AUTHOR_CANNOT_VOTE" || code === "ALREADY_REVIEWED") {
    return code;
  }
  return null;
}
