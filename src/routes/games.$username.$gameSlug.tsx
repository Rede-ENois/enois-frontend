import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";
import { Gamepad2, TriangleAlert } from "lucide-react";

import { gamesApi } from "@/lib/api";
import { throwNotFoundOn404UnlessSessionHint } from "@/lib/route-not-found";

import { AppContainer } from "@/components/app-container";
import { RouteFallbackView } from "@/components/design-system/route-fallback-view";
import { GameDetail } from "@/components/games/game-detail";

export const Route = createFileRoute("/games/$username/$gameSlug")({
  loader: async ({ params }) => {
    try {
      return await gamesApi.bySlug(params.username, params.gameSlug);
    } catch (error) {
      // O dono abre o próprio jogo em qualquer estado; o SSR não enxerga a sessão.
      throwNotFoundOn404UnlessSessionHint(error);
      return null;
    }
  },
  head: ({ params }) => ({ meta: [{ title: `${params.gameSlug} · Jogos · Énóis` }] }),
  notFoundComponent: () => (
    <AppContainer>
      <RouteFallbackView
        icon={Gamepad2}
        title={texts.games.game.notFound}
        backHref="/games"
        backLabel={texts.games.title}
      />
    </AppContainer>
  ),
  errorComponent: () => (
    <AppContainer>
      <RouteFallbackView
        icon={TriangleAlert}
        title={texts.root.error.title}
        description={texts.root.error.description}
        retryLabel={texts.root.error.retry}
        backHref="/games"
        backLabel={texts.games.title}
      />
    </AppContainer>
  ),
  component: GamePage,
});

function GamePage() {
  const { username, gameSlug } = Route.useParams();
  const loaded = Route.useLoaderData();

  return (
    <AppContainer>
      <GameDetail username={username} gameSlug={gameSlug} initialGame={loaded} />
    </AppContainer>
  );
}
