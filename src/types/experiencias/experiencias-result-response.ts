import type { ExperienciasResultStatus } from "./experiencias-result-status";

export type ExperienciasResultResponse = {
  game: string;
  score: number;
  goal: number;
  rewardMf: number;
  status: ExperienciasResultStatus;
  lostMf: number;
  /** Perda perdoada porque a rodada bateu a meta ou o recorde antes de terminar. */
  lossWaived?: boolean;
  /** Bônus pago por superar o recorde global de outra conta (0 quando não houve). */
  recordBonusMf?: number;
  bestScore: number;
  rank: number;
};
