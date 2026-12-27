import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { SettingsWellbeingPage } from "@/components/design-system/settings-wellbeing-page";

export const Route = createFileRoute("/configuracoes/bem-estar")({
  head: () => ({ meta: [{ title: texts.settings.wellbeing.seoTitle }] }),
  component: SettingsWellbeingPage,
});
