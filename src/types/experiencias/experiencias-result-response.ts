import type { ExperienciasResultStatus } from "./experiencias-result-status";

export type ExperienciasResultResponse = {
  game: string;
  score: number;
  goal: number;
  rewardMf: number;
  status: ExperienciasResultStatus;
  lostMf: number;
  bestScore: number;
  rank: number;
};
