import { useEffect } from "react";

import { Link } from "@tanstack/react-router";

import { texts } from "@/texts";
import { AppearancePanel, AppearanceResetButton } from "@rede-enois/design-system/domain";
import { Palette, UserRound } from "lucide-react";

import { useAppearancePanelState } from "@/components/appearance/use-appearance-panel-state";

import { SettingsCard, SettingsPageHeader, SettingsSection } from "./settings-shell";
import { VisualPreferencesSection } from "./settings-visual-preferences";

/**
 * "Aparência do aplicativo": tema, cores e preferências visuais de QUEM OLHA. Vale neste
 * aparelho (e na conta como preferência local); não muda o que outras pessoas veem no perfil —
 * isso mora em "Personalização do perfil". Sair da página encerra qualquer tema em prévia.
 */
export function SettingsAppearancePage() {
  const { panel, clearPreview, reset } = useAppearancePanelState();

  useEffect(() => () => clearPreview(), [clearPreview]);

  return (
    <div className="space-y-8">
      <SettingsPageHeader
        icon={Palette}
        title={texts.settings.appearance.title}
        description={texts.settings.appearance.description}
      />

      <SettingsSection
        title={texts.settings.appearance.themeTitle}
        description={texts.settings.appearance.themeHint}
      >
        <SettingsCard className="p-3 sm:p-4">
          <AppearancePanel {...panel} />

          <div className="mt-3 flex justify-start border-t border-border-soft pt-3">
            <AppearanceResetButton onReset={reset} />
          </div>
        </SettingsCard>
      </SettingsSection>

      <VisualPreferencesSection />

      <SettingsSection
        icon={UserRound}
        title={texts.settings.appearance.profileTitle}
        description={texts.settings.appearance.profileHint}
      >
        <SettingsCard className="p-4">
          <Link
            to="/configuracoes/perfil"
            className="inline-flex text-sm font-medium text-primary underline underline-offset-4 hover:text-text-strong"
          >
            {texts.settings.appearance.profileLink}
          </Link>
        </SettingsCard>
      </SettingsSection>
    </div>
  );
}
