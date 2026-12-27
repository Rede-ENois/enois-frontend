import { useMemo } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { LojaItem } from "@/types/application/loja/loja-item";
import { useToast } from "@rede-enois/design-system/ui";

import { lojaApi } from "@/lib/api";
import { cosmeticErrorMessage, invalidateCosmetics, profileCardData } from "@/lib/cosmetics";
import { useCurrentUser } from "@/lib/current-user";

import { OwnedItemsView } from "@/components/design-system/owned-items-view";

/** Container de "Meus itens": busca o catálogo e liga equipar/tirar à view do design system. */
export function OwnedItems({ onGoToStore }: { onGoToStore?: () => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: me } = useCurrentUser();
  const catalog = useQuery({ queryKey: ["loja", "oldest"], queryFn: () => lojaApi.catalog() });
  const equip = useMutation({
    mutationFn: (id: string) => lojaApi.equip(id),
    onSuccess: () => {
      invalidateCosmetics(queryClient);
      toast(texts.cosmetics.equipped, "success");
    },
    onError: (error: unknown) => toast(cosmeticErrorMessage(error), "error"),
  });
  const unequip = useMutation({
    mutationFn: (id: string) => lojaApi.unequip(id),
    onSuccess: () => {
      invalidateCosmetics(queryClient);
      toast(texts.cosmetics.unequipped, "success");
    },
    onError: (error: unknown) => toast(cosmeticErrorMessage(error), "error"),
  });
  const preview = useMemo(() => (me ? profileCardData(me) : { name: "" }), [me]);
  const busy = (id: string): boolean =>
    (equip.isPending && equip.variables === id) || (unequip.isPending && unequip.variables === id);

  return (
    <OwnedItemsView
      items={catalog.data as LojaItem[] | undefined}
      user={preview}
      loading={catalog.isPending}
      error={catalog.isError}
      actionPending={equip.isPending || unequip.isPending}
      busy={busy}
      onRetry={() => void catalog.refetch()}
      onEquip={(id) => equip.mutate(id)}
      onUnequip={(id) => unequip.mutate(id)}
      onGoToStore={onGoToStore}
    />
  );
}
