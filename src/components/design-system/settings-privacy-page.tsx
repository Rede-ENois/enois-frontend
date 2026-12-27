import { usePreferencesStore } from "@/stores/preferences.store";
import { texts } from "@/texts";
import { useMessages } from "@rede-enois/design-system";
import { EyeOff, Flag, ShieldOff, VolumeX } from "lucide-react";

import {
  SettingsCard,
  SettingsLinkRow,
  SettingsList,
  SettingsPageHeader,
  SettingsSection,
  SettingsToggleRow,
} from "./settings-shell";

/**
 * "Privacidade": o que aparece revelado para quem está olhando (preferência do aparelho) e as
 * listas/registros de pessoas e moderação. Não inventa controles: bloqueios, silenciados e
 * denúncias abrem as páginas que já existem.
 */
export function SettingsPrivacyPage() {
  const messages = useMessages().accountAppearance;
  const accountMessages = useMessages().accountSettings;
  const revealSensitiveMedia = usePreferencesStore((state) => state.revealSensitiveMedia);
  const setRevealSensitiveMedia = usePreferencesStore((state) => state.setRevealSensitiveMedia);

  return (
    <div className="space-y-8">
      <SettingsPageHeader
        icon={EyeOff}
        title={texts.settings.privacy.title}
        description={texts.settings.privacy.description}
      />

      <SettingsSection
        title={texts.settings.privacy.displayTitle}
        description={texts.settings.privacy.displayHint}
      >
        <SettingsCard>
          <SettingsList>
            <SettingsToggleRow
              title={messages.revealSensitiveMedia}
              hint={messages.revealSensitiveMediaHint}
              checked={revealSensitiveMedia}
              onCheckedChange={setRevealSensitiveMedia}
            />
          </SettingsList>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection
        title={texts.settings.privacy.peopleTitle}
        description={texts.settings.privacy.peopleHint}
      >
        <SettingsCard>
          <SettingsList>
            <SettingsLinkRow
              icon={ShieldOff}
              title={accountMessages.blockedUsers}
              hint={accountMessages.hints.blockedUsers}
              to="/bloqueados"
            />
            <SettingsLinkRow
              icon={VolumeX}
              title={accountMessages.mutedUsers}
              hint={accountMessages.hints.mutedUsers}
              to="/silenciados"
            />
            <SettingsLinkRow
              icon={Flag}
              title={accountMessages.myReports}
              hint={accountMessages.hints.myReports}
              to="/denuncias"
            />
          </SettingsList>
        </SettingsCard>
      </SettingsSection>
    </div>
  );
}
