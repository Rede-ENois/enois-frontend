import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { AdminAccountView } from "@/types/application/moderation/admin-account-view";
import type { ModeratorApplicationView } from "@/types/application/moderation/moderator-application-view";
import { ConfirmDialog, useToast } from "@rede-enois/design-system/ui";

import { moderationApi } from "@/lib/api";

import {
  AddModeratorFormView,
  AdminActionButton,
  AdminAddForm,
  AdminListRow,
  AdminListView,
  AdminSectionCard,
  ApplicationCard,
} from "@/components/design-system/applications-views";

/**
 * A aba "Candidaturas" (admin): admins, nomeação direta de moderador, moderadores ativos e as
 * candidaturas pendentes com aprovar/recusar.
 *
 * Era o último bloco grande de markup inline em `moderador.tsx`. Aqui só ficam estado e
 * mutações; os cartões e as listas moram em `applications-views.tsx`.
 */
export function ApplicationsSection() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["moderator", "applications"],
    queryFn: () => moderationApi.applications(),
    retry: false,
  });

  const { data: moderators, isLoading: moderatorsLoading } = useQuery({
    queryKey: ["moderator", "moderators"],
    queryFn: () => moderationApi.moderators(),
    retry: false,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["moderator", "applications"] });
    void queryClient.invalidateQueries({ queryKey: ["moderator", "moderators"] });
    void queryClient.invalidateQueries({ queryKey: ["moderator", "me"] });
  };

  const moderatorList = moderators ?? [];
  const applicationList = data ?? [];

  return (
    <>
      <AdminsSection onChanged={invalidate} />
      <AddModeratorForm onChanged={invalidate} />

      <AdminSectionCard title={texts.moderator.admin.moderatorsTitle}>
        <AdminListView
          loading={moderatorsLoading}
          empty={texts.moderator.admin.moderatorsEmpty}
          count={moderatorList.length}
        >
          {moderatorList.map((moderator) => (
            <ModeratorRow key={moderator.userId} moderator={moderator} onChanged={invalidate} />
          ))}
        </AdminListView>
      </AdminSectionCard>

      <AdminSectionCard title={texts.moderator.admin.applicationsTitle}>
        <AdminListView
          loading={isLoading}
          empty={texts.moderator.admin.applicationsEmpty}
          count={applicationList.length}
        >
          {applicationList.map((application) => (
            <ApplicationRow key={application.id} application={application} onDecided={invalidate} />
          ))}
        </AdminListView>
      </AdminSectionCard>
    </>
  );
}

function AdminsSection({ onChanged }: { onChanged: () => void }) {
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [revoking, setRevoking] = useState<string | null>(null);

  const { data: admins, isLoading } = useQuery({
    queryKey: ["moderator", "admins"],
    queryFn: () => moderationApi.admins(),
    retry: false,
  });

  const promover = useMutation({
    mutationFn: () => moderationApi.promoteAdmin(username.trim()),
    onSuccess: () => {
      toast(texts.moderator.admin.adminsPromoted(username.trim()), "success");
      setUsername("");
      onChanged();
    },
    onError: () => toast(texts.moderator.admin.adminsRevokeError, "error"),
  });

  const revogar = useMutation({
    mutationFn: (target: string) => moderationApi.revokeAdmin(target),
    onSuccess: () => {
      setRevoking(null);
      onChanged();
    },
    onError: () => {
      setRevoking(null);
      toast(texts.moderator.admin.adminsRevokeError, "error");
    },
  });

  const adminList = admins ?? [];

  return (
    <>
      <AdminSectionCard title={texts.moderator.admin.adminsTitle}>
        <AdminAddForm
          value={username}
          onValue={setUsername}
          placeholder={texts.moderator.admin.adminsAddPlaceholder}
          label={texts.moderator.admin.adminsAddLabel}
          submitLabel={texts.moderator.admin.adminsAdd}
          submitDisabled={promover.isPending || username.trim().length === 0}
          onSubmit={() => promover.mutate()}
        />

        <AdminListView
          loading={isLoading}
          empty={texts.moderator.admin.adminsEmpty}
          count={adminList.length}
        >
          {adminList.map((admin: AdminAccountView) => (
            <AdminListRow
              key={admin.id}
              title={admin.name ?? admin.username}
              subtitle={`@${admin.username}`}
              action={
                <AdminActionButton
                  label={texts.moderator.admin.adminsRevoke}
                  destructive
                  disabled={revogar.isPending}
                  onClick={() => setRevoking(admin.username)}
                />
              }
            />
          ))}
        </AdminListView>
      </AdminSectionCard>

      <ConfirmDialog
        open={revoking !== null}
        onOpenChange={(open) => !open && setRevoking(null)}
        title={texts.moderator.admin.adminsRevokeTitle}
        description={texts.moderator.admin.adminsRevokeBody(revoking ?? "")}
        confirmLabel={texts.moderator.admin.adminsRevoke}
        destructive
        pending={revogar.isPending}
        onConfirm={() => revoking && revogar.mutate(revoking)}
      />
    </>
  );
}

function ApplicationRow({
  application,
  onDecided,
}: {
  application: ModeratorApplicationView;
  onDecided: () => void;
}) {
  const { toast } = useToast();
  const [note, setNote] = useState("");

  const decide = useMutation({
    mutationFn: (approve: boolean) =>
      approve
        ? moderationApi.approveApplication(application.id, note.trim() || undefined)
        : moderationApi.rejectApplication(application.id, note.trim()),
    onSuccess: (_result, approve) => {
      toast(approve ? texts.moderator.admin.approved : texts.moderator.admin.rejected, "success");
      onDecided();
    },
    onError: () => toast(texts.moderator.admin.decisionError, "error"),
  });

  return (
    <ApplicationCard
      application={application}
      note={note}
      deciding={decide.isPending}
      onNote={setNote}
      onApprove={() => decide.mutate(true)}
      onReject={() => decide.mutate(false)}
    />
  );
}

/** Nomeação direta: o admin digita o username e a pessoa já entra como moderadora. */
function AddModeratorForm({ onChanged }: { onChanged: () => void }) {
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [note, setNote] = useState("");

  const appoint = useMutation({
    mutationFn: () => moderationApi.appoint(username.trim(), note.trim() || undefined),
    onSuccess: (result) => {
      toast(texts.moderator.admin.moderatorAdded(result.username ?? username.trim()), "success");
      setUsername("");
      setNote("");
      onChanged();
    },
    onError: () => toast(texts.moderator.admin.addModeratorError, "error"),
  });

  return (
    <AddModeratorFormView
      title={texts.moderator.admin.addModeratorTitle}
      description={texts.moderator.admin.addModeratorDescription}
      usernameLabel={texts.moderator.admin.username}
      username={username}
      onUsername={setUsername}
      usernamePlaceholder={texts.moderator.admin.usernamePlaceholder}
      noteLabel={texts.moderator.admin.note}
      note={note}
      onNote={setNote}
      notePlaceholder={texts.moderator.admin.notePlaceholder}
      submitLabel={texts.moderator.admin.addModerator}
      submitDisabled={appoint.isPending || username.trim().length === 0}
      onSubmit={() => {
        if (username.trim().length === 0) return;
        appoint.mutate();
      }}
    />
  );
}

function ModeratorRow({
  moderator,
  onChanged,
}: {
  moderator: ModeratorApplicationView;
  onChanged: () => void;
}) {
  const { toast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const revoke = useMutation({
    mutationFn: () => moderationApi.revoke(moderator.userId),
    onSuccess: () => {
      toast(texts.moderator.admin.revoked, "success");
      setConfirmOpen(false);
      onChanged();
    },
    onError: () => toast(texts.moderator.admin.revokeError, "error"),
  });

  const label = moderator.name ?? moderator.username ?? moderator.userId;

  return (
    <>
      <AdminListRow
        title={label}
        subtitle={moderator.username ? `@${moderator.username}` : undefined}
        action={
          <AdminActionButton
            label={texts.moderator.admin.revoke}
            destructive
            disabled={revoke.isPending}
            onClick={() => setConfirmOpen(true)}
          />
        }
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={texts.moderator.admin.revokeTitle}
        description={texts.moderator.admin.revokeBody(moderator.username ?? label)}
        confirmLabel={texts.moderator.admin.revoke}
        destructive
        pending={revoke.isPending}
        onConfirm={() => revoke.mutate()}
      />
    </>
  );
}
