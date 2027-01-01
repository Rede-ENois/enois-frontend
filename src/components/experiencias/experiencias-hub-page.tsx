import { useEffect } from "react";

import { hydrateExperiencias, useExperienciasStore } from "@/stores/experiencias.store";
import { texts } from "@/texts";
import type {
  ExperienciasHubHighlight,
  ExperienciasHubItem,
} from "@rede-enois/design-system/domain";
import { ExperienciasHub } from "@rede-enois/design-system/domain";

import { EXPERIENCIAS_GAME_IDS, isExperienciasGameId } from "@/lib/experiencias/jogos";

/** Minigames (/experiencias): destaques de Palavras e Édraw no topo e cartões com recordes locais. */
export function ExperienciasHubPage() {
  const best = useExperienciasStore((state) => state.best);
  const favorites = useExperienciasStore((state) => state.favorites);
  const toggleFavorite = useExperienciasStore((state) => state.toggleFavorite);

  useEffect(() => {
    hydrateExperiencias();
  }, []);

  const items: ExperienciasHubItem[] = EXPERIENCIAS_GAME_IDS.map((id) => ({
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
                                : "cats",
    bestScore: best[id] ?? 0,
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
      favorites={favorites}
      onToggleFavorite={(id) => {
        if (isExperienciasGameId(id)) toggleFavorite(id);
      }}
    />
  );
}
