import { useQuery } from "@tanstack/react-query";

import { DailyGamesPanel as DailyGamesPanelView } from "@rede-enois/design-system/domain";

import { dailyGamesRewardsApi, dailyMazeApi, dailyWordsApi } from "@/lib/api/daily-games";
import { formatFaisca } from "@/lib/faisca";

import { DailyMaze } from "@/components/daily-maze";
import { DailyWord } from "@/components/daily-word";
import { EdrawDailyStack } from "@/components/design-system/edraw-daily-stack";
import { EdrawGame } from "@/components/design-system/edraw-game-view";

/**
 * Palavras e Labirinto (jogos diários) como uma CATEGORIA dentro de "Jogos da comunidade".
 *
 * <p>O Blocos ficou oculto no painel e a aba "Jogos diários" saiu da navegação visível de /games;
 * Palavras e Labirinto continuam acessíveis pela categoria direta e pelo destaque de Palavras em
 * /experiencias. O painel também recebe o convite do Édraw no mesmo lugar.
 */
export function DailyGamesPanel() {
  const words = useQuery({
    queryKey: ["daily-games", "words", "today"],
    queryFn: () => dailyWordsApi.today(),
  });
  const maze = useQuery({
    queryKey: ["daily-games", "maze", "today"],
    queryFn: () => dailyMazeApi.today(),
  });
  const prizes = useQuery({
    queryKey: ["daily-games", "rewards", "prizes"],
    queryFn: () => dailyGamesRewardsApi.prizes(),
  });

  return (
    <EdrawDailyStack>
      <DailyGamesPanelView
        wordsStatus={words.data?.status}
        mazeStatus={maze.data?.status}
        prizes={prizes.data?.tiers.map((tier) => ({
          label: tier.label,
          amountLabel: formatFaisca(tier.amount),
        }))}
        communityHref="/games"
        words={<DailyWord />}
        maze={<DailyMaze />}
      />
      <EdrawGame />
    </EdrawDailyStack>
  );
}
