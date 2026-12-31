import type { ExperienciaReward } from "./experiencia-reward";

export type ExperienciaSubmitResult = {
  game: string;
  bestScore: number;
  reward: ExperienciaReward;
};
