import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { SettingsAccountPage } from "@/components/design-system/settings-account-page";

export const Route = createFileRoute("/configuracoes/conta")({
  head: () => ({ meta: [{ title: texts.settings.account.seoTitle }] }),
  component: SettingsAccountPage,
});
