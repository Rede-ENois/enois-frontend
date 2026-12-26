import { useState } from "react";

import { texts } from "@/texts";
import type { AdminReportActionKind } from "@/types/components/moderation/admin-report-action-kind";
import type { AdminReportActionsProps } from "@/types/components/moderation/admin-report-actions-props";
import { Button, ConfirmDialog } from "@rede-enois/design-system/ui";
import { Gavel, Megaphone, Trash2 } from "lucide-react";

/**
 * As ações administrativas de UMA denúncia da fila, no cartão do design system.
 *
 * O cartão do DS só tem o botão "Punir agora" quando o container passa `onPenalize`, e esse
 * `onPenalize` pede um motivo digitado (10+ caracteres) que o backend NÃO recebe: o endpoint
 * `/admin/reports/{id}/penalize` não tem corpo e grava o motivo da própria denúncia. Mostrar um
 * campo obrigatório que some no caminho seria mentira de interface; por isso a punição mora
 * aqui, com confirmação sem campo, junto de remover postagem, avisar e remover página — todas as
 * ações que antes repetiam o mesmo cartão. Cada uma confirma antes e diz o que acontece.
 *
 * A punição só é oferecida quando o servidor pode aplicá-la (`canPenalize`): página empresarial
 * sai pela ação própria e alvo sem autor claro (perfil, vaga) não tem conta para restringir —
 * nesses o backend responde `CANNOT_PENALIZE`.
 */
export function AdminReportActions({ report, pending, onAction }: AdminReportActionsProps) {
  const [confirming, setConfirming] = useState<AdminReportActionKind | null>(null);
  const isCompany = report.targetType === "COMPANY";
  const isPost = report.targetType === "POST";
  const canPenalize = !isCompany && report.authorId !== null;

  const run = (action: AdminReportActionKind) => {
    setConfirming(null);
    void onAction(report.reportId, action);
  };

  return (
    <>
      {isPost ? (
        <Button
          size="sm"
          variant="outline"
          className="w-auto rounded-full gap-1.5"
          disabled={pending}
          onClick={() => setConfirming("remove")}
        >
          <Trash2 className="h-3.5 w-3.5" />

          <span>{texts.moderator.reports.removePost}</span>
        </Button>
      ) : null}

      {isCompany ? (
        <Button
          size="sm"
          variant="destructive"
          className="w-auto rounded-full gap-1.5"
          disabled={pending}
          onClick={() => setConfirming("remove-company")}
        >
          <Trash2 className="h-3.5 w-3.5" />

          <span>{texts.moderator.reports.removeCompany}</span>
        </Button>
      ) : null}

      {canPenalize ? (
        <Button
          size="sm"
          variant="destructive"
          className="w-auto rounded-full gap-1.5"
          disabled={pending}
          onClick={() => setConfirming("penalize")}
        >
          <Gavel className="h-3.5 w-3.5" />

          <span>{texts.moderator.reports.adminPenalize}</span>
        </Button>
      ) : null}

      <Button
        size="sm"
        variant="outline"
        className="w-auto rounded-full gap-1.5"
        disabled={pending}
        onClick={() => setConfirming("warn")}
      >
        <Megaphone className="h-3.5 w-3.5" />

        <span>{texts.moderator.reports.warn}</span>
      </Button>

      <ConfirmDialog
        open={confirming === "remove"}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={texts.moderator.reports.removeTitle}
        description={texts.moderator.reports.removeBody}
        confirmLabel={texts.moderator.reports.removePost}
        destructive
        pending={pending}
        onConfirm={() => run("remove")}
      />
      <ConfirmDialog
        open={confirming === "remove-company"}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={texts.moderator.reports.removeCompanyTitle}
        description={texts.moderator.reports.removeCompanyBody}
        confirmLabel={texts.moderator.reports.removeCompany}
        destructive
        pending={pending}
        onConfirm={() => run("remove-company")}
      />
      <ConfirmDialog
        open={confirming === "penalize"}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={texts.moderator.reports.adminPenalize}
        description={texts.moderator.reports.penalizeDescription}
        confirmLabel={texts.moderator.reports.adminPenalize}
        destructive
        pending={pending}
        onConfirm={() => run("penalize")}
      />
      <ConfirmDialog
        open={confirming === "warn"}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={texts.moderator.reports.warn}
        description={texts.moderator.reports.warnBody}
        confirmLabel={texts.moderator.reports.warn}
        pending={pending}
        onConfirm={() => run("warn")}
      />
    </>
  );
}
