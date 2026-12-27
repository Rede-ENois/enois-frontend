import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { SettingsNotificationsPage } from "@/components/design-system/settings-notifications-page";

export const Route = createFileRoute("/configuracoes/notificacoes")({
  head: () => ({ meta: [{ title: texts.settings.notifications.seoTitle }] }),
  component: SettingsNotificationsPage,
});
