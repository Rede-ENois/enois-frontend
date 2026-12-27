import { texts } from "@/texts";
import { Bell, BellRing } from "lucide-react";

import { useNotificationPreferences } from "@/components/notifications/use-notification-preferences";

import { DevicePushControl, NotificationPreferencesFields } from "./notifications-views";
import { SettingsCard, SettingsPageHeader, SettingsSection } from "./settings-shell";

/**
 * "Notificações": separa o que é permissão do navegador NESTE aparelho (avisos push) do que é
 * preferência da conta (o que gera aviso, e-mail, silêncio, categorias e comunidades). As duas
 * partes leem o mesmo estado, sem consultas duplicadas.
 */
export function SettingsNotificationsPage() {
  const state = useNotificationPreferences();
  const pushVisible = state.push.available || state.push.denied;

  return (
    <div className="space-y-8">
      <SettingsPageHeader
        icon={Bell}
        title={texts.settings.notifications.title}
        description={texts.settings.notifications.description}
      />

      <SettingsSection
        icon={BellRing}
        title={texts.notificationPreferences.deviceTitle}
        description={texts.settings.notifications.deviceHint}
      >
        <SettingsCard className="p-4">
          {pushVisible ? (
            <DevicePushControl push={state.push} />
          ) : (
            <p className="text-sm text-text-subtle">
              {texts.settings.notifications.deviceUnavailable}
            </p>
          )}
        </SettingsCard>
      </SettingsSection>

      <SettingsSection
        title={texts.settings.notifications.preferencesTitle}
        description={texts.settings.notifications.preferencesHint}
      >
        <NotificationPreferencesFields state={state} />
      </SettingsSection>
    </div>
  );
}
