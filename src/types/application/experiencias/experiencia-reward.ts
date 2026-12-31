import type { ExperienciaRewardStatus } from "./experiencia-reward-status";

export type ExperienciaReward = {
  granted: boolean;
  amount: number;
  status: ExperienciaRewardStatus;
};
