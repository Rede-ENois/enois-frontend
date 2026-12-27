import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { SettingsAppearancePage } from "@/components/design-system/settings-appearance-page";

export const Route = createFileRoute("/configuracoes/aparencia")({
  head: () => ({ meta: [{ title: texts.settings.appearance.seoTitle }] }),
  component: SettingsAppearancePage,
});
