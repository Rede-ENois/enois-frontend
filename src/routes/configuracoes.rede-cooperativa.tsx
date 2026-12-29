import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { SettingsCooperativeNetworkPage } from "@/components/design-system/settings-cooperative-network-page";

export const Route = createFileRoute("/configuracoes/rede-cooperativa")({
  head: () => ({ meta: [{ title: texts.settings.cooperative.seoTitle }] }),
  component: SettingsCooperativeNetworkPage,
});
