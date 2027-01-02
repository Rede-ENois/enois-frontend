import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { requireAuth } from "@/lib/require-auth";

import { AppContainer } from "@/components/app-container";
import { ExperienciasMinaPage } from "@/components/experiencias/experiencias-mina-page";

export const Route = createFileRoute("/experiencias/mina")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: texts.experiencias.mina.seoTitle }] }),
  component: ExperienciasMinaRoute,
});

function ExperienciasMinaRoute() {
  return (
    <AppContainer>
      <ExperienciasMinaPage />
    </AppContainer>
  );
}
