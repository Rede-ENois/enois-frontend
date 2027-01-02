import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { requireAuth } from "@/lib/require-auth";

import { AppContainer } from "@/components/app-container";
import { ExperienciasFortalezaPage } from "@/components/experiencias/experiencias-fortaleza-page";

export const Route = createFileRoute("/experiencias/fortaleza")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: texts.experiencias.fortaleza.seoTitle }] }),
  component: ExperienciasFortalezaRoute,
});

function ExperienciasFortalezaRoute() {
  return (
    <AppContainer>
      <ExperienciasFortalezaPage />
    </AppContainer>
  );
}
