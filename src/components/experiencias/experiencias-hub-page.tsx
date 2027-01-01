import { useEffect } from "react";

import { hydrateExperiencias, useExperienciasStore } from "@/stores/experiencias.store";
import { texts } from "@/texts";
import type { ExperienciasHubItem } from "@rede-enois/design-system/domain";
import { ExperienciasHub } from "@rede-enois/design-system/domain";

import { EXPERIENCIAS_GAME_IDS } from "@/lib/experiencias/jogos";

/** Hub /experiencias: cartões com conteúdo do app e recordes guardados no aparelho. */
export function ExperienciasHubPage() {
  const best = useExperienciasStore((state) => state.best);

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
                : id === "desvia"
                  ? "dodge"
                  : id === "pares"
                    ? "pairs"
                    : "cats",
    bestScore: best[id] ?? 0,
  }));

  return <ExperienciasHub items={items} />;
}
