import { useEffect, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { toModerationReportData } from "@/routes/-moderador/report-data";
import { reportVoteBlockedMessage, voteFailureReason } from "@/routes/-moderador/vote-blocked";
import { texts } from "@/texts";
import type { ModeratorVoteBlockedReason } from "@/types/application/moderation/moderator-vote-blocked-reason";
import type { AdminReportActionKind } from "@/types/components/moderation/admin-report-action-kind";
import type { ModerationReportVote } from "@rede-enois/design-system/domain";
import { useToast } from "@rede-enois/design-system/ui";

import { moderationApi } from "@/lib/api";
import { reportsAdminApi } from "@/lib/api/reports-admin";

import { AdminReportActions } from "@/components/design-system/admin-report-actions";
import { ModeratorReportList } from "@/components/design-system/moderator-report-list";
import { PostTopicForm } from "@/components/design-system/post-topic-form";

/**
 * A aba "Denúncias" do painel de moderação: busca a fila, traduz para o cartão do design system
 * e liga as mutações de voto e das ações administrativas.
 *
 * O voto bloqueado (`voteBlockedReason` que o back manda em cada linha) continua aparecendo na
 * própria linha: antes o botão ficava desligado sem explicar, e o erro do voto só vinha num aviso
 * genérico. O erro do voto também grava o motivo aqui, na linha certa.
 *
 * As ações administrativas são confirmadas uma a uma por `AdminReportActions` (remover postagem,
 * avisar, punir agora e remover página). "Punir agora" não pede motivo digitado porque o endpoint
 * `/admin/reports/{id}/penalize` não recebe um: ele grava o motivo da própria denúncia.
 */
export function ModeratorReportsSection({
  admin,
  onPendingCount,
}: {
  admin: boolean;
  onPendingCount?: (count: number) => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [failedVote, setFailedVote] = useState<{
    reportId: string;
    reason: ModeratorVoteBlockedReason | null;
  }>();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["moderator", "reports"],
    queryFn: () => moderationApi.reports(),
    retry: false,
  });

  useEffect(() => {
    if (data) onPendingCount?.(data.length);
  }, [data, onPendingCount]);

  const vote = useMutation({
    mutationFn: ({ reportId, vote }: { reportId: string; vote: ModerationReportVote }) =>
      moderationApi.vote(reportId, vote),
    onSuccess: (result) => {
      setFailedVote(undefined);
      toast(result.message, "success");
      void queryClient.invalidateQueries({ queryKey: ["moderator", "reports"] });
    },
    onError: (error, variables) => {
      const reason = voteFailureReason(error);
      setFailedVote({ reportId: variables.reportId, reason });
      if (!reason) toast(texts.moderator.reports.voteError, "error");
    },
  });

  const recategorize = useMutation({
    mutationFn: ({ targetId, topic }: { targetId: string; topic: string }) =>
      reportsAdminApi.setPostTopic(targetId, topic),
    onSuccess: () => {
      toast(texts.moderator.reports.recategorizeDone, "success");
      void queryClient.invalidateQueries({ queryKey: ["moderator", "reports"] });
    },
    onError: (error) =>
      toast(
        error instanceof Error ? error.message : texts.moderator.reports.recategorizeError,
        "error",
      ),
  });

  const adminAction = useMutation({
    mutationFn: ({ reportId, action }: { reportId: string; action: AdminReportActionKind }) => {
      if (action === "remove")
        return reportsAdminApi.deletePost(reportId, "Removido pelo painel de moderador");
      if (action === "remove-company") return reportsAdminApi.removeCompany(reportId);
      if (action === "penalize") return reportsAdminApi.penalize(reportId);
      return reportsAdminApi.warn(reportId);
    },
    onSuccess: (_result, variables) => {
      toast(
        variables.action === "remove"
          ? texts.moderator.reports.removeDone
          : variables.action === "remove-company"
            ? texts.moderator.reports.removeCompanyDone
            : variables.action === "penalize"
              ? texts.moderator.reports.penalizeDone
              : texts.moderator.reports.warnDone,
        "success",
      );
      void queryClient.invalidateQueries({ queryKey: ["moderator", "reports"] });
    },
    onError: () => toast(texts.moderator.reports.actionError, "error"),
  });

  const reports = data ?? [];

  return (
    <ModeratorReportList
      reports={reports.map(toModerationReportData)}
      admin={admin}
      loading={isLoading}
      error={isError}
      pending={vote.isPending || adminAction.isPending || recategorize.isPending}
      onRetry={() => void refetch()}
      onVote={(reportId, choice) => vote.mutate({ reportId, vote: choice })}
      blockedFor={(reportId) => {
        const report = reports.find((item) => item.reportId === reportId);
        return report ? reportVoteBlockedMessage(report, failedVote) : null;
      }}
      adminControlsFor={(reportId) => {
        const report = reports.find((item) => item.reportId === reportId);
        if (!report) return null;
        return (
          <AdminReportActions
            report={report}
            pending={adminAction.isPending || vote.isPending}
            onAction={(id, action) =>
              new Promise<boolean>((resolve) => {
                adminAction.mutate(
                  { reportId: id, action },
                  { onSuccess: () => resolve(true), onError: () => resolve(false) },
                );
              })
            }
          />
        );
      }}
      topicControlsFor={(reportId) => {
        const report = reports.find((item) => item.reportId === reportId);
        if (!report || report.targetType !== "POST") return null;
        return (
          <PostTopicForm
            pending={recategorize.isPending}
            onApply={(topic) =>
              new Promise<boolean>((resolve) => {
                recategorize.mutate(
                  { targetId: report.targetId, topic },
                  { onSuccess: () => resolve(true), onError: () => resolve(false) },
                );
              })
            }
          />
        );
      }}
    />
  );
}
