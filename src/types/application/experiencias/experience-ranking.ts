import type { ExperienceRankingEntry } from "./experience-ranking-entry";

export type ExperienceRanking = {
  game: string;
  items: ExperienceRankingEntry[];
};
