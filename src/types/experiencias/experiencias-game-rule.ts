import type { ExperienciasGameId } from "./experiencias-game-id";

/** Regra publicada pelo servidor para um jogo: meta, prêmio do dia, limites e custo do erro. */
export type ExperienciasGameRule = {
  id: ExperienciasGameId;
  goal: number;
  rewardMf: number;
  minDurationMs: number;
  maxScore: number;
  lossPerMistakeMf: number;
};
