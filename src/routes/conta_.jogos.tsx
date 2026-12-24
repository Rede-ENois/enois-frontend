import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { requireAuth } from "@/lib/require-auth";

import { AppContainer } from "@/components/app-container";
import { LinkedGamesPage } from "@/components/design-system/linked-games-page";

export const Route = createFileRoute("/conta_/jogos")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: texts.account.linkedGames.seoTitle }] }),
  component: LinkedGamesRoute,
});

function LinkedGamesRoute() {
  return (
    <AppContainer>
      <LinkedGamesPage />
    </AppContainer>
  );
}
