import { useMemo } from "react";

import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { usePreferencesStore } from "@/stores/preferences.store";
import { texts } from "@/texts";
import { emptyProfileAppearance } from "@/types/application/profile/profile-appearance";
import { ProfileCard, ProfileLookPanel, ProfileThemeScope } from "@rede-enois/design-system/domain";
import { Button, LoadingState } from "@rede-enois/design-system/ui";
import { Eye, Info, Palette, UserRound } from "lucide-react";

import { contributorSealsApi } from "@/lib/api";
import { profileCardData } from "@/lib/cosmetics";
import { useCurrentUser } from "@/lib/current-user";

import { useProfileLookPanelState } from "@/components/appearance/use-profile-look-panel-state";

import { SettingsCard, SettingsPageHeader, SettingsSection } from "./settings-shell";

/**
 * "Personalização do perfil": como OUTRAS PESSOAS veem a vitrine. É escrita no perfil (o
 * "Salvar" grava o documento no servidor; identidade e itens gravam na hora, como já era). Não
 * compartilha estado com o tema do aplicativo — aquele é de quem olha e vale neste aparelho.
 */
export function SettingsProfilePage() {
  const { data: profile, isPending, isError, refetch } = useCurrentUser();
  const fallbackAppearance = useMemo(() => emptyProfileAppearance(), []);

  // A tag de contribuinte só aparece para quem tem selo de contribuição verificado.
  const { data: contributorSeals } = useQuery({
    queryKey: ["contributor-seals", profile?.username],
    queryFn: () =>
      profile?.username ? contributorSealsApi.byUsername(profile.username) : Promise.resolve([]),
    enabled: Boolean(profile?.username),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const { panel, draft } = useProfileLookPanelState({
    value: profile?.profileAppearance ?? fallbackAppearance,
    onPreview: () => undefined,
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

  const themeMode = usePreferencesStore((state) => state.theme);
  const previewProfile = profile ? profileCardData(profile) : { name: "" };

  if (isPending) {
    return (
      <div className="space-y-6">
        <SettingsPageHeader
          icon={UserRound}
          title={texts.settings.profile.title}
          description={texts.settings.profile.description}
        />
        <LoadingState />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <SettingsPageHeader
          icon={UserRound}
          title={texts.settings.profile.title}
          description={texts.settings.profile.description}
        />

        <SettingsCard className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p role="alert" className="min-w-0 text-sm text-text-subtle">
            {texts.settings.profile.loadError}
          </p>

          <Button
            size="sm"
            variant="outline"
            className="w-auto rounded-full"
            onClick={() => void refetch()}
          >
            {texts.common.tryAgain}
          </Button>
        </SettingsCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SettingsPageHeader
        icon={UserRound}
        title={texts.settings.profile.title}
        description={texts.settings.profile.description}
      />

      <div className="flex flex-wrap items-start gap-3 rounded-2xl border border-primary/25 bg-primary-soft/40 p-4 text-sm leading-relaxed text-text-strong">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />

        <div className="min-w-0 flex-1 space-y-1.5">
          <p>{texts.settings.profile.publicNotice}</p>

          <Link
            to="/configuracoes/aparencia"
            className="inline-flex items-center gap-1.5 font-medium text-primary underline underline-offset-4 hover:text-text-strong"
          >
            <Palette className="h-3.5 w-3.5" aria-hidden />

            <>{texts.settings.profile.appThemeLink}</>
          </Link>
        </div>
      </div>

      <SettingsSection
        icon={Eye}
        title={texts.settings.profile.previewTitle}
        description={texts.settings.profile.previewHint}
      >
        <div className="grid gap-3 md:grid-cols-2">
          <div className="min-w-0 space-y-1.5">
            <p className="text-xs font-medium uppercase tracking-wide text-text-subtle">
              {texts.settings.profile.previewSocial}
            </p>

            <ProfileThemeScope look={draft.social} mode={themeMode}>
              <ProfileCard profile={previewProfile} compact />
            </ProfileThemeScope>
          </div>

          <div className="min-w-0 space-y-1.5">
            <p className="text-xs font-medium uppercase tracking-wide text-text-subtle">
              {texts.settings.profile.previewProfessional}
            </p>

            <ProfileThemeScope look={draft.professional} mode={themeMode}>
              <ProfileCard profile={previewProfile} compact />
            </ProfileThemeScope>
          </div>
        </div>
      </SettingsSection>

      <SettingsCard className="p-3 sm:p-4">
        <ProfileLookPanel {...panel} />
      </SettingsCard>
    </div>
  );
}
