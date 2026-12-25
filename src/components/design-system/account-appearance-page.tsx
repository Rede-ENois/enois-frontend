import { useQuery } from "@tanstack/react-query";

import { usePreferencesStore } from "@/stores/preferences.store";
import { texts } from "@/texts";
import { emptyProfileAppearance } from "@/types/application/profile/profile-appearance";
import { AccountAppearance } from "@rede-enois/design-system/domain";

import { contributorSealsApi } from "@/lib/api";
import { useCurrentUser } from "@/lib/current-user";

import { useAppearancePanelState } from "@/components/appearance/use-appearance-panel-state";
import { useProfileLookPanelState } from "@/components/appearance/use-profile-look-panel-state";
import { HealthyUsagePanel } from "@/components/design-system/healthy-usage-panel";
import { NotificationPreferencesPanel } from "@/components/notifications/notification-preferences-panel";

/**
 * Página única de "Aparência e personalização" (`/conta/aparencia`): o tema e as cores do app, a
 * aparência da vitrine, o uso saudável e a personalização, os avisos e a privacidade, um atrás
 * do outro. Mora em `components/design-system` porque desenha a rota e a regra
 * `no-front-markup` não deixa markup na app.
 *
 * O tema e a vitrine são os mesmos painéis dos diálogos (`useAppearancePanelState`,
 * `useProfileLookPanelState`); o uso saudável reusa o `HealthyUsagePanel` do diálogo de Conta,
 * incluindo a aba de avisos. Nada aqui inventa estado uma segunda vez.
 */
export function AccountAppearancePage() {
  const { data: profile } = useCurrentUser();
  const revealSensitiveMedia = usePreferencesStore((state) => state.revealSensitiveMedia);
  const setRevealSensitiveMedia = usePreferencesStore((state) => state.setRevealSensitiveMedia);

  // A tag de contribuinte só aparece para quem tem selo de contribuição verificado.
  const { data: contributorSeals } = useQuery({
    queryKey: ["contributor-seals", profile?.username],
    queryFn: () =>
      profile?.username ? contributorSealsApi.byUsername(profile.username) : Promise.resolve([]),
    enabled: Boolean(profile?.username),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const {
    panel: appearancePanel,
    clearPreview,
    reset: resetAppearance,
  } = useAppearancePanelState();
  const { panel: lookPanel } = useProfileLookPanelState({
    open: true,
    value: profile?.profileAppearance ?? emptyProfileAppearance(),
    onPreview: () => {},
    onLeave: clearPreview,
    profile: {
      name: profile?.name,
      nameFont: profile?.nameFont ?? undefined,
      nameColor: profile?.nameColor,
      nameTheme: profile?.nameTheme ?? undefined,
      contributor: (contributorSeals?.length ?? 0) > 0,
      contributorTagColor: profile?.contributorTagColor ?? null,
      messages: {
        tabIdentity: texts.appearance.profileLookTabIdentity,
        tabItems: texts.appearance.profileLookTabItems,
      },
    },
  });

  return (
    <AccountAppearance
      backHref="/conta"
      appTheme={{ ...appearancePanel, onReset: resetAppearance }}
      profileLook={lookPanel}
      wellbeing={<HealthyUsagePanel />}
      notifications={<NotificationPreferencesPanel />}
      privacy={{
        revealSensitiveMedia,
        onToggleRevealSensitiveMedia: setRevealSensitiveMedia,
      }}
    />
  );
}
