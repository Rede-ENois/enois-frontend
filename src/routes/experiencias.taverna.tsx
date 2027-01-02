import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { requireAuth } from "@/lib/require-auth";

import { AppContainer } from "@/components/app-container";
import { ExperienciasTavernaPage } from "@/components/experiencias/experiencias-taverna-page";

export const Route = createFileRoute("/experiencias/taverna")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: texts.experiencias.taverna.seoTitle }] }),
  component: ExperienciasTavernaRoute,
});

function ExperienciasTavernaRoute() {
  return (
    <AppContainer>
      <ExperienciasTavernaPage />
    </AppContainer>
  );
}
