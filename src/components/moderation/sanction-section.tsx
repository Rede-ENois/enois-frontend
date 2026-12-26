import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { ModeratorMeView } from "@/types/application/moderation/moderator-me-view";
import type { SanctionProposalDecision } from "@/types/application/moderation/sanction-proposal-decision";
import type { SanctionProposalView } from "@/types/application/moderation/sanction-proposal-view";
import { ConfirmDialog, useToast } from "@rede-enois/design-system/ui";

import { moderationApi } from "@/lib/api";

import { SanctionSectionView } from "@/components/design-system/moderator-panel-view";
import {
  SanctionFormView,
  SanctionProposalCard,
  SanctionQueueView,
} from "@/components/design-system/sanction-views";

import { PenaltiesSection } from "./penalties-section";

/**
 * A aba "Usuários": punir direto (moderador com o time pequeno, ou admin), a votação de punição
 * entre moderadores (a partir de `minModeratorsForSanction`), a fila de propostas abertas e,
 * para admin, as penalidades aplicadas.
 *
 * Antes tudo isso era markup inline na rota `moderador.tsx`, com dois `<select>` crus copiados.
 * Os selects agora são o `Select` do design system (cor declarada das opções no tema escuro), e
 * os desenhos moram em `sanction-views.tsx`. A regra de quem pode o quê continua no back.
 */
export function SanctionSection({ me }: { me: ModeratorMeView }) {
  const votingEnabled = me.moderatorCount >= me.minModeratorsForSanction;

  return (
    <>
      {(me.moderator || me.admin) && <DirectSanctionForm />}

      {me.moderator &&
        (votingEnabled ? (
          <SanctionVoting />
        ) : (
          <SanctionSectionView
            title={texts.moderator.sanction.lockedTitle}
            description={texts.moderator.sanction.locked(
              me.moderatorCount,
              me.minModeratorsForSanction,
            )}
          />
        ))}

      <SanctionProposalQueue me={me} votingEnabled={votingEnabled} />

      {/* Só o admin corrige penalidade já aplicada; o moderador vê o que a API libera. */}
      {me.admin && <PenaltiesSection />}
    </>
  );
}

function DirectSanctionForm() {
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [type, setType] = useState<"RESTRICTION" | "BAN">("RESTRICTION");
  const [reason, setReason] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const sanction = useMutation({
    mutationFn: () => moderationApi.sanctionUser(username.trim(), type, reason.trim()),
    onSuccess: (result) => {
      toast(texts.moderator.admin.done(result.username, result.type), "success");
      setUsername("");
      setReason("");
      setType("RESTRICTION");
    },
    onError: () => toast(texts.moderator.admin.error, "error"),
  });

  const valid = username.trim().length > 0 && reason.trim().length >= 10;

  return (
    <>
      <SanctionFormView
        title={texts.moderator.admin.sanctionTitle}
        description={texts.moderator.admin.sanctionDescription}
        usernameLabel={texts.moderator.admin.username}
        usernameAriaLabel={texts.moderator.admin.usernamePlaceholder}
        usernamePlaceholder={texts.moderator.admin.usernamePlaceholder}
        username={username}
        onUsername={setUsername}
        typeLabel={texts.moderator.admin.type}
        type={type}
        onType={setType}
        reasonLabel={texts.moderator.admin.reason}
        reasonAriaLabel={texts.moderator.admin.reasonPlaceholder}
        reasonPlaceholder={texts.moderator.admin.reasonPlaceholder}
        reason={reason}
        onReason={setReason}
        submitLabel={texts.moderator.admin.apply}
        submitDisabled={!valid}
        onSubmit={() => {
          if (valid) setConfirmOpen(true);
        }}
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={texts.moderator.admin.confirmTitle}
        description={texts.moderator.admin.confirmBody(username.trim(), type)}
        confirmLabel={texts.moderator.admin.apply}
        destructive
        pending={sanction.isPending}
        onConfirm={() => {
          setConfirmOpen(false);
          sanction.mutate();
        }}
      />
    </>
  );
}

/** Proposta de punição: o moderador vota e o limiar é recalculado pelo backend. */
function SanctionVoting() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [username, setUsername] = useState("");
  const [type, setType] = useState<"RESTRICTION" | "BAN">("RESTRICTION");
  const [reason, setReason] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const propose = useMutation({
    mutationFn: () => moderationApi.proposeSanction(username.trim(), type, reason.trim()),
    onSuccess: () => {
      toast(texts.moderator.sanction.proposed, "success");
      setUsername("");
      setReason("");
      setType("RESTRICTION");
      void queryClient.invalidateQueries({ queryKey: ["moderator", "sanction-proposals"] });
    },
    onError: (error) =>
      toast(
        error instanceof Error ? error.message : texts.moderator.sanction.proposeError,
        "error",
      ),
  });

  const valid = username.trim().length > 0 && reason.trim().length >= 10;

  return (
    <>
      <SanctionFormView
        title={texts.moderator.sanction.title}
        description={texts.moderator.sanction.description}
        usernameLabel={texts.moderator.sanction.target}
        usernameAriaLabel={texts.moderator.sanction.targetPlaceholder}
        usernamePlaceholder={texts.moderator.sanction.targetPlaceholder}
        username={username}
        onUsername={setUsername}
        typeLabel={texts.moderator.sanction.type}
        type={type}
        onType={setType}
        reasonLabel={texts.moderator.sanction.reason}
        reasonAriaLabel={texts.moderator.sanction.reasonPlaceholder}
        reasonPlaceholder={texts.moderator.sanction.reasonPlaceholder}
        reason={reason}
        onReason={setReason}
        submitLabel={texts.moderator.sanction.propose}
        submitDisabled={!valid}
        onSubmit={() => {
          if (valid) setConfirmOpen(true);
        }}
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={texts.moderator.admin.confirmTitle}
        description={texts.moderator.admin.confirmBody(username.trim(), type)}
        confirmLabel={texts.moderator.sanction.propose}
        destructive
        pending={propose.isPending}
        onConfirm={() => {
          setConfirmOpen(false);
          propose.mutate();
        }}
      />
    </>
  );
}

function SanctionProposalQueue({
  me,
  votingEnabled,
}: {
  me: ModeratorMeView;
  votingEnabled: boolean;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["moderator", "sanction-proposals"],
    queryFn: () => moderationApi.sanctionProposals(),
    retry: false,
  });
  const proposals = data ?? [];

  return (
    <SanctionQueueView
      title={texts.moderator.sanction.queueTitle}
      empty={texts.moderator.sanction.empty}
      loading={isLoading}
      count={proposals.length}
    >
      {proposals.map((proposal) => (
        <SanctionProposalRow
          key={proposal.id}
          proposal={proposal}
          canVote={me.moderator && votingEnabled}
          canCancel={me.admin}
        />
      ))}
    </SanctionQueueView>
  );
}

function SanctionProposalRow({
  proposal,
  canVote,
  canCancel,
}: {
  proposal: SanctionProposalView;
  canVote: boolean;
  canCancel: boolean;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const vote = useMutation({
    mutationFn: ({ decision, note }: { decision: "APPROVE" | "REJECT"; note: string }) =>
      moderationApi.voteSanction(proposal.id, decision, note.trim() || undefined),
    onSuccess: (result: SanctionProposalDecision) => {
      toast(result.message || texts.moderator.sanction.voted, "success");
      void queryClient.invalidateQueries({ queryKey: ["moderator", "sanction-proposals"] });
      void queryClient.invalidateQueries({ queryKey: ["moderator", "me"] });
    },
    onError: () => toast(texts.moderator.sanction.voteError, "error"),
  });

  const cancel = useMutation({
    mutationFn: () => moderationApi.cancelSanction(proposal.id),
    onSuccess: () => {
      toast(texts.moderator.sanction.cancelled, "success");
      void queryClient.invalidateQueries({ queryKey: ["moderator", "sanction-proposals"] });
    },
    onError: () => toast(texts.moderator.sanction.cancelError, "error"),
  });

  return (
    <SanctionProposalCard
      proposal={proposal}
      canVote={canVote}
      canCancel={canCancel}
      voting={vote.isPending}
      cancelling={cancel.isPending}
      onVote={(decision, note) => vote.mutate({ decision, note })}
      onCancel={() => cancel.mutate()}
    />
  );
}
