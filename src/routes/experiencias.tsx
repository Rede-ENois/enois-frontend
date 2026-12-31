import { createFileRoute } from "@tanstack/react-router";

import { AppContainer } from "@/components/app-container";
import { ExperienciasPage } from "@/components/experiencias/experiencias-page";

export const Route = createFileRoute("/experiencias")({
  head: () => ({ meta: [{ title: "Experiências · Énóis" }] }),
  component: ExperienciasRoute,
});

function ExperienciasRoute() {
  return (
    <AppContainer>
      <ExperienciasPage />
    </AppContainer>
  );
}
