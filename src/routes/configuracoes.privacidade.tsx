import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { SettingsPrivacyPage } from "@/components/design-system/settings-privacy-page";

export const Route = createFileRoute("/configuracoes/privacidade")({
  head: () => ({ meta: [{ title: texts.settings.privacy.seoTitle }] }),
  component: SettingsPrivacyPage,
});
