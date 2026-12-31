import { createFileRoute } from "@tanstack/react-router";

import { AppContainer } from "@/components/app-container";
import { ExperienciasMinigames } from "@/components/design-system/experiencias-minigames";

export const Route = createFileRoute("/experiencias")({
  head: () => ({ meta: [{ title: "Experiências · Énóis" }] }),
  component: ExperienciasPage,
});

function ExperienciasPage() {
  return (
    <AppContainer>
      <ExperienciasMinigames />
    </AppContainer>
  );
}
