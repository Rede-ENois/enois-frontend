import { useEffect } from "react";

import { useQuery } from "@tanstack/react-query";

import { hydrateExperiencias, useExperienciasStore } from "@/stores/experiencias.store";
import { texts } from "@/texts";
import type {
  ExperienciasHubAchievement,
  ExperienciasHubHighlight,
  ExperienciasHubHistoryEntry,
  ExperienciasHubItem,
} from "@rede-enois/design-system/domain";
import { ExperienciasHub } from "@rede-enois/design-system/domain";

import { experienciasApi } from "@/lib/api/experiencias";
import { walletApi } from "@/lib/api/wallet";
import { dataHora } from "@/lib/date/format";
import { EXPERIENCIAS_GAME_IDS, isExperienciasGameId } from "@/lib/experiencias/jogos";
import { formatFaisca } from "@/lib/faisca";
import { useIsAuthenticated } from "@/lib/use-auth";

/** Minigames (/experiencias): destaques, histórico recente, filtros, favoritos e cartões. */
export function ExperienciasHubPage() {
  const authenticated = useIsAuthenticated();
  const best = useExperienciasStore((state) => state.best);
  const favorites = useExperienciasStore((state) => state.favorites);
  const history = useExperienciasStore((state) => state.history);
  const toggleFavorite = useExperienciasStore((state) => state.toggleFavorite);

  useEffect(() => {
    hydrateExperiencias();
  }, []);

  const rules = useQuery({
    queryKey: ["experiencias", "regras"],
    queryFn: () => experienciasApi.rules(),
    staleTime: 5 * 60_000,
  });
  const ruleById = new Map((rules.data?.games ?? []).map((rule) => [rule.id, rule]));
  const wallet = useQuery({
    queryKey: ["carteira"],
    queryFn: () => walletApi.wallet(),
    enabled: authenticated,
    staleTime: 30_000,
  });
  const balanceLabel = wallet.data ? formatFaisca(wallet.data.balance) : null;
  const achievementsQuery = useQuery({
    queryKey: ["experiencias", "conquistas"],
    queryFn: () => experienciasApi.achievements(),
    enabled: authenticated,
    staleTime: 30_000,
  });
  const achievementTexts: Record<string, { title: string; description: string }> =
    texts.experiencias.achievements;
  const achievements: ExperienciasHubAchievement[] = (achievementsQuery.data?.items ?? []).flatMap(
    (item) => {
      const info = achievementTexts[item.code];
      if (!info) return [];
      return [
        {
          id: item.code,
          title: info.title,
          description: info.description,
          unlocked: item.unlocked,
          ...(item.achievedAt !== null ? { achievedAtLabel: dataHora(item.achievedAt) } : {}),
        },
      ];
    },
  );

  const items: ExperienciasHubItem[] = EXPERIENCIAS_GAME_IDS.map((id) => {
    const rule = ruleById.get(id);
    const riskFree = rule ? rule.lossPerMistakeMf <= 0 : false;
    const taverna = id === "taverna";
    const mina = id === "mina";
    const cronicas = id === "cronicas";
    const fortaleza = id === "fortaleza";
    return {
      id,
      ...texts.experiencias.jogos[id],
      href: `/experiencias/${id}`,
      tone:
        id === "na_mosca"
          ? "aim"
          : id === "eco"
            ? "memory"
            : id === "empilha"
              ? "timing"
              : id === "ritmo"
                ? "rhythm"
                : id === "anzol"
                  ? "fishing"
                  : id === "desvia" || id === "labirinto"
                    ? "dodge"
                    : id === "pares"
                      ? "pairs"
                      : id === "circuito"
                        ? "circuit"
                        : id === "cesta"
                          ? "aim"
                          : id === "pula"
                            ? "timing"
                            : id === "balanca"
                              ? "aim"
                              : id === "traco"
                                ? "aim"
                                : id === "quebra_cabeca"
                                  ? "pairs"
                                  : id === "mina"
                                    ? "circuit"
                                    : id === "cronicas"
                                      ? "dodge"
                                      : id === "fortaleza"
                                        ? "circuit"
                                        : "cats",
      bestScore: best[id] ?? 0,
      ...(taverna
        ? {
            rewardLabel: texts.experiencias.cards.tavernaReward,
            riskLabel: texts.experiencias.cards.noRisk,
            riskFree: true,
          }
        : mina
          ? {
              rewardLabel: texts.experiencias.cards.minaReward,
              riskLabel: texts.experiencias.cards.noRisk,
              riskFree: true,
            }
          : cronicas
            ? {
                rewardLabel: texts.experiencias.cards.cronicasReward,
                riskLabel: texts.experiencias.cards.noRisk,
                riskFree: true,
              }
            : fortaleza
              ? {
                  rewardLabel: texts.experiencias.cards.fortalezaReward,
                  riskLabel: texts.experiencias.cards.fortalezaRisk,
                  riskFree: false,
                }
              : rule
                ? {
                    rewardLabel: texts.experiencias.cards.reward(
                      formatFaisca(rule.rewardMf),
                      rule.goal,
                    ),
                    riskLabel: riskFree
                      ? texts.experiencias.cards.noRisk
                      : texts.experiencias.cards.risk(formatFaisca(rule.lossPerMistakeMf)),
                    riskFree,
                  }
                : {}),
    };
  });

  const historyEntries: ExperienciasHubHistoryEntry[] = history
    .filter((entry) => isExperienciasGameId(entry.game))
    .slice(0, 4)
    .map((entry) => ({
      id: entry.id,
      gameId: entry.game,
      title: texts.experiencias.jogos[entry.game].title,
      href: `/experiencias/${entry.game}`,
      score: entry.score,
      playedAtLabel: dataHora(entry.playedAt),
    }));

  const highlights: ExperienciasHubHighlight[] = [
    {
      ...texts.experiencias.highlights.palavras,
      href: "/palavras",
    },
    {
      ...texts.experiencias.highlights.edraw,
      href: "/edraw",
    },
  ];

  return (
    <ExperienciasHub
      items={items}
      highlights={highlights}
      history={historyEntries}
      achievements={achievements}
      favorites={favorites}
      {...(balanceLabel ? { balanceLabel, balanceHref: "/carteira" } : {})}
      onToggleFavorite={(id) => {
        if (isExperienciasGameId(id)) toggleFavorite(id);
      }}
    />
  );
}
