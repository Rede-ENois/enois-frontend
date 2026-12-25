import { type ComponentProps, useEffect, useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { usePreferencesStore } from "@/stores/preferences.store";
import type { ProfileNameFont } from "@/types/application/cosmetics/profile-name-font";
import type { ProfileNameTheme } from "@/types/application/cosmetics/profile-name-theme";
import {
  type AppearanceNameStyleSelection,
  ProfileIdentitySection,
} from "@rede-enois/design-system/domain";

import { cosmeticsApi } from "@/lib/api";
import { readCardTilt, writeCardTilt } from "@/lib/lite-mode";
import { useIsAuthenticated } from "@/lib/use-auth";

import { ProfileCardTiltControl } from "@/components/design-system/profile-card-tilt-control";
import { useDeviceSwitch } from "@/components/design-system/use-device-switch";
import { OwnedItems } from "@/components/wallet/owned-items";

/**
 * Identidade do perfil (estilo do nome e tag de contribuinte) pronta para o separador da
 * "Aparência do perfil".
 *
 * É escolha de QUEM É OLHADO — acompanha o perfil e os outros veem —, por isso fica aqui e não
 * nas cores do app. A escolha vale na hora e grava no servidor na hora, como já era no tema.
 */
export function ProfileIdentityTab({
  profileName,
  profileNameFont,
  profileNameColor,
  profileNameTheme,
  contributor = false,
  contributorTagColor = null,
  messages,
}: {
  profileName?: string;
  profileNameFont?: ProfileNameFont;
  profileNameColor?: string | null;
  profileNameTheme?: ProfileNameTheme;
  contributor?: boolean;
  contributorTagColor?: string | null;
  messages: ComponentProps<typeof ProfileIdentitySection>["messages"];
}) {
  const queryClient = useQueryClient();
  const displayNameFont = usePreferencesStore((state) => state.displayNameFont);
  const setDisplayNameFont = usePreferencesStore((state) => state.setDisplayNameFont);
  const displayNameColor = usePreferencesStore((state) => state.displayNameColor);
  const setDisplayNameColor = usePreferencesStore((state) => state.setDisplayNameColor);
  const displayNameTheme = usePreferencesStore((state) => state.displayNameTheme);
  const setDisplayNameTheme = usePreferencesStore((state) => state.setDisplayNameTheme);
  const [tagColor, setTagColor] = useState<string | null>(contributorTagColor);
  // O 3D do cartão é escolha deste aparelho (não do perfil): grava na hora, como a cor da tag.
  const [cardTilt, setCardTilt] = useDeviceSwitch(readCardTilt);

  useEffect(() => {
    setTagColor(contributorTagColor);
  }, [contributorTagColor]);

  const invalidateIdentity = () => {
    void queryClient.invalidateQueries({ queryKey: ["profile"] });
    void queryClient.invalidateQueries({ queryKey: ["me"] });
  };

  const nameStyleMutation = useMutation({
    mutationFn: cosmeticsApi.setNameStyle,
    onSuccess: invalidateIdentity,
  });

  const contributorTagMutation = useMutation({
    mutationFn: cosmeticsApi.setContributorTagColor,
    onSuccess: invalidateIdentity,
  });

  const nameStyle: AppearanceNameStyleSelection = {
    theme: displayNameTheme ?? profileNameTheme ?? null,
    font: displayNameFont ?? profileNameFont ?? null,
    color: displayNameColor ?? profileNameColor ?? null,
  };

  return (
    <>
      <ProfileIdentitySection
        messages={messages}
        profileName={profileName}
        nameStyle={nameStyle}
        onNameStyleChange={(next) => {
          setDisplayNameTheme(next.theme);
          setDisplayNameFont(next.font);
          setDisplayNameColor(next.color);
          // O DS deixa "sem escolha" (null) para o padrão; o servidor guarda sempre um tema.
          nameStyleMutation.mutate({ ...next, theme: next.theme ?? "DEFAULT" });
        }}
        contributorTagColor={tagColor}
        onContributorTagColorChange={
          contributor
            ? (color) => {
                setTagColor(color);
                contributorTagMutation.mutate({ color });
              }
            : undefined
        }
      />
      <ProfileCardTiltControl
        checked={cardTilt}
        onChange={(on) => {
          setCardTilt(on);
          writeCardTilt(on);
        }}
      />
    </>
  );
}

/**
 * Itens possuídos (molduras, emblemas e banners) para equipar de dentro do perfil, sem passar
 * pela carteira (issue #566, agora aqui pela #1356).
 */
export function OwnedItemsTab({ onLeave }: { onLeave: () => void }) {
  const navigate = useNavigate();
  const authenticated = useIsAuthenticated();

  if (!authenticated) return undefined;

  return (
    <OwnedItems
      onGoToStore={() => {
        // Sair para a loja é o mesmo que fechar: senão uma vitrine experimentada continua
        // vestida na próxima tela.
        onLeave();
        void navigate({ to: "/carteira", search: { tab: "loja" } });
      }}
    />
  );
}
