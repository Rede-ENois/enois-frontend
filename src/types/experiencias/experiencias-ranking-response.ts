import type { ExperienciasRankingEntry } from "./experiencias-ranking-entry";

export type ExperienciasRankingResponse = {
  game: string;
  entries: ExperienciasRankingEntry[];
};
