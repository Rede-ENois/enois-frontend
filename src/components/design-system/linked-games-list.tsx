import { texts } from "@/texts";
import type { GameLinkedItem } from "@/types/application/games/game-linked-item";
import { Button, EmptyState, LoadingState } from "@rede-enois/design-system/ui";
import { Gamepad2 } from "lucide-react";

/**
 * A lista de "Jogos vinculados" (#514), desenhada aqui porque o design system só tem o bloco
 * embutido na página do jogo (o `linkedGames` do `GameDetail` exige um jogo): a rota da conta
 * precisa da lista sozinha, com o botão de desvincular cada jogo.
 */
export function LinkedGamesList({
  games,
  loading,
  busy,
  onUnlink,
  confirmUnlink,
}: {
  games: GameLinkedItem[];
  loading: boolean;
  busy: boolean;
  onUnlink: (id: string) => void;
  confirmUnlink?: (title: string) => boolean;
}) {
  return (
    <section className="surface-card space-y-3 p-4">
      <h2 className="text-base font-medium text-text-strong">{texts.account.linkedGames.title}</h2>

      <p className="text-sm text-muted-foreground">{texts.account.linkedGames.description}</p>

      {loading ? (
        <LoadingState />
      ) : games.length === 0 ? (
        <EmptyState icon={Gamepad2} title={texts.account.linkedGames.empty} />
      ) : (
        <ul className="divide-y divide-border-soft overflow-hidden rounded-2xl border border-border-soft">
          {games.map((game) => (
            <li key={game.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <a
                  href={`/games/${encodeURIComponent(game.slug)}`}
                  className="truncate text-sm font-semibold text-text-strong hover:underline"
                >
                  {game.title}
                </a>

                <p className="truncate text-xs text-text-subtle">{game.url}</p>
              </div>

              <Button
                variant="outline"
                size="sm"
                className="shrink-0 rounded-full"
                disabled={busy}
                onClick={() => {
                  if (confirmUnlink && !confirmUnlink(game.title)) return;
                  onUnlink(game.id);
                }}
              >
                {busy
                  ? texts.games.game.linkedGames.unlinking
                  : texts.games.game.linkedGames.unlink(game.title)}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
