import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { texts } from "@/texts";
import { useToast } from "@rede-enois/design-system/ui";
import { ArrowLeft } from "lucide-react";

import { gamesApi } from "@/lib/api";
import { isAuthenticated, useIsAuthenticated } from "@/lib/use-auth";

import { LinkedGamesList } from "./linked-games-list";

/**
 * "Jogos vinculados" (#514): a lista do que guarda o progresso na conta, com o desvincular de
 * cada jogo. A página do próprio jogo também mostra/desfaz o vínculo dele; aqui é o lugar de
 * ver todos e limpar os que não interessam mais. Mora em `components/design-system` porque
 * desenha a rota (com o link de volta) e a regra `no-front-markup` não deixa markup na app.
 */
export function LinkedGamesPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const authenticated = useIsAuthenticated();

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["games", "vinculo"],
    queryFn: () => gamesApi.linked(),
    enabled: authenticated && isAuthenticated(),
  });

  const desvincular = useMutation({
    mutationFn: (id: string) => gamesApi.unlink(id),
    onSuccess: () => {
      toast(texts.games.game.linkedGames.unlinked, "success");
      void queryClient.invalidateQueries({ queryKey: ["games", "vinculo"] });
    },
    onError: () => toast(texts.games.game.linkedGames.unlinkError, "error"),
  });

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <Link
        to="/configuracoes/conta"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />

        <>{texts.account.linkedGames.back}</>
      </Link>

      {isError ? (
        <p className="text-sm text-muted-foreground">
          {texts.account.linkedGames.loadError}{" "}
          <button
            type="button"
            className="text-primary hover:underline"
            onClick={() => void refetch()}
          >
            {texts.account.linkedGames.retry}
          </button>
        </p>
      ) : (
        <LinkedGamesList
          games={data ?? []}
          loading={isPending}
          busy={desvincular.isPending}
          onUnlink={(id) => desvincular.mutate(id)}
          confirmUnlink={(title) => window.confirm(texts.account.linkedGames.unlinkConfirm(title))}
        />
      )}
    </div>
  );
}
