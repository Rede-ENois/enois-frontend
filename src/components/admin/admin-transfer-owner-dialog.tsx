import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { AdminEntityKind } from "@/types/application/admin-entity/admin-entity-kind";
import type { AdminTransferOwnerDialogProps } from "@/types/components/admin/admin-transfer-owner-dialog-props";
import { AdminTransferOwnerSection } from "@rede-enois/design-system/domain";

import { adminEntitiesApi } from "@/lib/api/admin-entities";

import { adminMemberRows } from "./admin-members-view";

const PAGE_SIZE = 100;

/**
 * Passa a administração de uma comunidade ou grupo para um membro ATIVO, quando o dono atual está
 * sem login há mais de 7 dias (issue #1392). Quem decide é o backend: a tela só oferece a ação
 * quando o overview diz `ownerInactive`, e dono ativo, alvo inativo ou não-membro voltam 409/404
 * e aparecem como erro, não como sucesso. A view é do design system (`AdminTransferOwnerSection`).
 */
export function AdminTransferOwnerDialog({
  open,
  onOpenChange,
  kind,
  entityId,
  entityName,
  ownerId,
  onTransferred,
}: AdminTransferOwnerDialogProps) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const adminLabels = kind === "community" ? texts.communities.admin : texts.groups.admin;
  const labels = adminLabels.transfer;

  const members = useQuery({
    queryKey: ["admin-entity-members", kind, entityId, "", 0, PAGE_SIZE],
    queryFn: () =>
      kind === "community"
        ? adminEntitiesApi.communityMembers(entityId, "", 0, PAGE_SIZE)
        : adminEntitiesApi.groupMembers(entityId, "", 0, PAGE_SIZE),
    enabled: open,
  });

  const rows = adminMemberRows(members.data, adminLabels.roles);
  // Quem já é o dono não recebe a administração; o backend recusa o alvo inativo com 409.
  const candidates = rows.filter((member) => member.userId !== ownerId);

  const transfer = useMutation({
    mutationFn: ({ newOwnerId, reason }: { newOwnerId: string; reason: string }) =>
      kind === "community"
        ? adminEntitiesApi.transferCommunity(entityId, newOwnerId, reason)
        : adminEntitiesApi.transferGroup(entityId, newOwnerId, reason),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-entity-members", kind, entityId] });
      void queryClient.invalidateQueries({ queryKey: ["admin-entity-overview", kind, entityId] });
      void queryClient.invalidateQueries({ queryKey: ["community", entityId] });
      void queryClient.invalidateQueries({ queryKey: ["group", entityId] });
      onTransferred();
      onOpenChange(false);
    },
    onError: (failure: Error) => setError(failure.message || labels.error),
  });

  return (
    <AdminTransferOwnerSection
      open={open}
      onOpenChange={(next: boolean) => {
        if (next) setError(null);
        onOpenChange(next);
      }}
      entityName={entityName}
      title={labels.title}
      description={labels.description(entityName)}
      reasonLabel={labels.reasonLabel}
      reasonPlaceholder={labels.reasonPlaceholder}
      reasonTooShort={labels.reasonTooShort}
      emptyLabel={labels.empty}
      confirmLabel={labels.confirm}
      cancelLabel={texts.common.cancel}
      lastLogin={(when: string) => `${labels.lastLogin}: ${when}`}
      neverLoggedIn={labels.neverLoggedIn}
      candidates={candidates.map((member) => ({
        userId: member.userId,
        username: member.username,
        name: member.name,
        avatar: member.avatar,
        lastLoginLabel: member.lastLoginLabel ?? null,
      }))}
      loading={members.isLoading}
      error={error}
      pending={transfer.isPending}
      onConfirm={(userId: string, reason: string) =>
        transfer.mutate({ newOwnerId: userId, reason })
      }
    />
  );
}
