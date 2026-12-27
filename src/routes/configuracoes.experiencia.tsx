import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { SettingsExperiencePage } from "@/components/design-system/settings-experience-page";

export const Route = createFileRoute("/configuracoes/experiencia")({
  head: () => ({ meta: [{ title: texts.settings.experience.seoTitle }] }),
  component: SettingsExperiencePage,
});
