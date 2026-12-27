import { useEffect, useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { ProfileAppearance } from "@/types/application/profile/profile-appearance";
import { toProfileAppearance } from "@/types/application/profile/profile-appearance";
import type { ProfileLookOwner } from "@/types/components/appearance/profile-look-owner";
import { defaultMessages } from "@rede-enois/design-system";
import { useToast } from "@rede-enois/design-system/ui";

import { profileApi } from "@/lib/api";
import { useIsAuthenticated } from "@/lib/use-auth";

import { OwnedItemsTab, ProfileIdentityTab } from "./profile-look-dialog-parts";

/**
 * Estado da "Aparência da vitrine" (os dois lados do perfil, com tema e ajustes finos de cada
 * um, mais os separadores Identidade e Itens), usado pela página única de "Aparência e
 * personalização".
 *
 * Diferente do tema do app: aquela escolha é de QUEM OLHA e vale neste dispositivo (e na
 * conta, como preferência); esta é de QUEM É OLHADO e acompanha o perfil, então é uma escrita
 * no servidor e sem isso não tem efeito para ninguém. O "Salvar" grava a vitrine; a
 * identidade grava na hora de cada escolha, como já era.
 *
 * `onPreview` recebe o documento em edição para a página do perfil se vestir com ele antes de
 * salvar. Sair para a loja ou salvar limpa a prévia (o chamador decide o que mais fazer).
 */
export function useProfileLookPanelState({
  value,
  onPreview,
  profile,
}: {
  value: ProfileAppearance;
  onPreview: (next: ProfileAppearance | null) => void;
  profile: ProfileLookOwner;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const authenticated = useIsAuthenticated();
  const [draft, setDraft] = useState<ProfileAppearance>(() => toProfileAppearance(value));

  // Refazer a consulta não pode apagar o que a pessoa acabou de escolher: o rascunho só
  // acompanha o valor gravado enquanto ninguém mexeu aqui. O documento salvo é o mesmo que a
  // mutação põe no cache, que é o que chega em `value` depois do "Salvar".
  useEffect(() => {
    setDraft(toProfileAppearance(value));
  }, [value]);

  const save = useMutation({
    mutationFn: (next: ProfileAppearance) => profileApi.setProfileAppearance(next),
    onSuccess: (saved) => {
      // A gravação volta do servidor limpa (é ele que valida): o cache usa o documento salvo,
      // não o rascunho, para tela e próxima abertura contarem a mesma história.
      queryClient.setQueryData(["me"], (previous: unknown) =>
        previous && typeof previous === "object"
          ? { ...previous, profileAppearance: saved, profileLook: saved.social }
          : previous,
      );
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      onPreview(null);
    },
    onError: () => {
      // O rascunho fica na tela: erro de servidor não pode apagar o que a pessoa escolheu.
      toast("Não foi possível salvar a aparência do perfil.", "error");
    },
  });

  const identitySlot = (
    <ProfileIdentityTab
      profileName={profile.name}
      profileNameFont={profile.nameFont}
      profileNameColor={profile.nameColor}
      profileNameTheme={profile.nameTheme}
      contributor={profile.contributor}
      contributorTagColor={profile.contributorTagColor}
      messages={defaultMessages.appearanceDialog}
    />
  );

  const panel = {
    value: draft,
    messages: profile.messages
      ? { ...defaultMessages.profileLookDialog, ...profile.messages }
      : undefined,
    onDraftChange: (next: ProfileAppearance) => {
      setDraft(next);
      onPreview(next);
    },
    onSave: (next: ProfileAppearance) => {
      setDraft(next);
      save.mutate(next);
    },
    saving: save.isPending,
    identitySlot,
    itemsSlot: authenticated ? (
      <OwnedItemsTab
        onLeave={() => {
          onPreview(null);
        }}
      />
    ) : undefined,
  };

  return { panel, draft };
}
