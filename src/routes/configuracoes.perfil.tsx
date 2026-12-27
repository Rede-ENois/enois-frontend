import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { SettingsProfilePage } from "@/components/design-system/settings-profile-page";

export const Route = createFileRoute("/configuracoes/perfil")({
  head: () => ({ meta: [{ title: texts.settings.profile.seoTitle }] }),
  component: SettingsProfilePage,
});
