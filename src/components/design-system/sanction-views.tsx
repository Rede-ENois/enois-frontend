import { useState } from "react";

import { texts } from "@/texts";
import type { SanctionFormViewProps } from "@/types/components/moderation/sanction-form-view-props";
import type { SanctionProposalCardProps } from "@/types/components/moderation/sanction-proposal-card-props";
import type { SanctionQueueViewProps } from "@/types/components/moderation/sanction-queue-view-props";
import {
  Badge,
  Button,
  ConfirmDialog,
  Input,
  LoadingState,
  Select,
  Textarea,
} from "@rede-enois/design-system/ui";
import { Check, X } from "lucide-react";

/**
 * O desenho do formulário de punição, compartilhado entre a punição direta e a proposta de
 * votação: mesmos campos, mesmos rótulos, mesmo `Select` do design system.
 */
export function SanctionFormView({
  title,
  description,
  usernameLabel,
  usernameAriaLabel,
  usernamePlaceholder,
  username,
  onUsername,
  typeLabel,
  type,
  onType,
  reasonLabel,
  reasonAriaLabel,
  reasonPlaceholder,
  reason,
  onReason,
  submitLabel,
  submitDisabled,
  onSubmit,
}: SanctionFormViewProps) {
  return (
    <section className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4 sm:p-5">
      <h2 className="text-base font-medium">{title}</h2>

      <p className="text-sm text-muted-foreground">{description}</p>

      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <label className="block space-y-1">
          <span className="text-sm font-medium text-text-strong">{usernameLabel}</span>

          <Input
            aria-label={usernameAriaLabel}
            value={username}
            onChange={(event) => onUsername(event.target.value)}
            maxLength={80}
            placeholder={usernamePlaceholder}
          />
        </label>

        <label className="block space-y-1">
          <span className="text-sm font-medium text-text-strong">{typeLabel}</span>

          <Select
            value={type}
            onChange={(event) => onType(event.target.value as "RESTRICTION" | "BAN")}
          >
            <option value="RESTRICTION">{texts.moderator.admin.restriction}</option>

            <option value="BAN">{texts.moderator.admin.ban}</option>
          </Select>
        </label>

        <label className="block space-y-1">
          <span className="text-sm font-medium text-text-strong">{reasonLabel}</span>

          <Textarea
            aria-label={reasonAriaLabel}
            value={reason}
            onChange={(event) => onReason(event.target.value)}
            maxLength={1000}
            rows={3}
            placeholder={reasonPlaceholder}
          />
        </label>

        <Button
          type="submit"
          variant="destructive"
          className="rounded-full"
          disabled={submitDisabled}
        >
          {submitLabel}
        </Button>
      </form>
    </section>
  );
}

/** A fila de propostas: título, carregando, vazia ou os cartões. */
export function SanctionQueueView({
  title,
  empty,
  loading,
  count,
  children,
}: SanctionQueueViewProps) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">{title}</h2>

      {loading ? (
        <LoadingState />
      ) : count === 0 ? (
        <p className="rounded-2xl border border-border-soft bg-surface-card p-4 text-sm text-text-subtle">
          {empty}
        </p>
      ) : (
        <ul className="space-y-3">{children}</ul>
      )}
    </section>
  );
}

/** Um cartão de proposta de punição, com os votos e o cancelamento (admin). */
export function SanctionProposalCard({
  proposal,
  canVote,
  canCancel,
  voting,
  cancelling,
  onVote,
  onCancel,
}: SanctionProposalCardProps) {
  const [note, setNote] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const pending = proposal.status === "PENDING";

  return (
    <li className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm text-text-strong">
            <span className="font-medium">@{proposal.targetUsername}</span>
            {proposal.targetName && (
              <span className="text-text-subtle"> · {proposal.targetName}</span>
            )}
          </p>

          {proposal.proposer && (
            <p className="text-xs text-text-subtle">
              {texts.moderator.sanction.proposedBy(proposal.proposer)}
            </p>
          )}
        </div>

        <Badge variant="outline">
          {proposal.type === "BAN" ? texts.moderator.admin.ban : texts.moderator.admin.restriction}
        </Badge>
      </div>

      <p className="whitespace-pre-wrap text-sm text-text-strong">{proposal.reason}</p>

      <p className="text-sm text-text-subtle">
        {texts.moderator.sanction.progress(
          proposal.approveVotes,
          proposal.rejectVotes,
          proposal.requiredVotes,
        )}
      </p>

      {proposal.myVote && (
        <p className="text-xs text-text-subtle">
          {proposal.myVote === "APPROVE"
            ? texts.moderator.sanction.myVoteApprove
            : texts.moderator.sanction.myVoteReject}
        </p>
      )}

      {canVote && pending && (
        <div className="space-y-2">
          <Input
            aria-label={texts.moderator.sanction.notePlaceholder}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={1000}
            placeholder={texts.moderator.sanction.notePlaceholder}
          />

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              className="rounded-full"
              disabled={voting}
              onClick={() => onVote("APPROVE", note)}
            >
              <Check className="mr-1 h-3.5 w-3.5" />

              <span>{texts.moderator.sanction.approve}</span>
            </Button>

            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={voting}
              onClick={() => onVote("REJECT", note)}
            >
              <X className="mr-1 h-3.5 w-3.5" />

              <span>{texts.moderator.sanction.reject}</span>
            </Button>
          </div>
        </div>
      )}

      {canCancel && pending && (
        <>
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            disabled={cancelling}
            onClick={() => setConfirmCancel(true)}
          >
            {texts.moderator.sanction.cancel}
          </Button>

          <ConfirmDialog
            open={confirmCancel}
            onOpenChange={setConfirmCancel}
            title={texts.moderator.sanction.cancelTitle}
            description={texts.moderator.sanction.cancelBody(proposal.targetUsername)}
            confirmLabel={texts.moderator.sanction.cancel}
            destructive
            pending={cancelling}
            onConfirm={() => {
              setConfirmCancel(false);
              onCancel();
            }}
          />
        </>
      )}
    </li>
  );
}
