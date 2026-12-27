import { Outlet, createFileRoute, useMatchRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { requireAuth } from "@/lib/require-auth";

import { AppContainer } from "@/components/app-container";
import { SettingsOverviewPage } from "@/components/design-system/settings-overview-page";
import { SettingsLayout } from "@/components/design-system/settings-shell";

/**
 * Central de configurações (`/configuracoes`): a mãe desenha a casca (navegação lateral no
 * desktop, voltar no celular) e, no endereço exato, a visão geral; as filhas têm página própria
 * e renderizam pelo `Outlet`, preservando URL, histórico e deep link.
 */
export const Route = createFileRoute("/configuracoes")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: texts.settings.seoTitle }] }),
  component: ConfiguracoesRoute,
});

function ConfiguracoesRoute() {
  const matchRoute = useMatchRoute();
  const isOverview = matchRoute({ to: "/configuracoes", fuzzy: false });

  return (
    <AppContainer>
      <SettingsLayout>{isOverview ? <SettingsOverviewPage /> : <Outlet />}</SettingsLayout>
    </AppContainer>
  );
}
