import { Outlet, createFileRoute, useMatchRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { AppContainer } from "@/components/app-container";
import { ExperienciasHubPage } from "@/components/experiencias/experiencias-hub-page";

export const Route = createFileRoute("/experiencias")({
  head: () => ({ meta: [{ title: texts.experiencias.seoTitle }] }),
  component: ExperienciasRoute,
});

/** /experiencias é o hub; /experiencias/$jogo é a rota filha de cada brincadeira. */
function ExperienciasRoute() {
  const matchRoute = useMatchRoute();
  return matchRoute({ to: "/experiencias", fuzzy: false }) ? (
    <AppContainer>
      <ExperienciasHubPage />
    </AppContainer>
  ) : (
    <Outlet />
  );
}
