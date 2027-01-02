import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { requireAuth } from "@/lib/require-auth";

import { AppContainer } from "@/components/app-container";
import { ExperienciasCronicasPage } from "@/components/experiencias/experiencias-cronicas-page";

export const Route = createFileRoute("/experiencias/cronicas")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: texts.experiencias.cronicas.seoTitle }] }),
  component: ExperienciasCronicasRoute,
});

function ExperienciasCronicasRoute() {
  return (
    <AppContainer>
      <ExperienciasCronicasPage />
    </AppContainer>
  );
}
