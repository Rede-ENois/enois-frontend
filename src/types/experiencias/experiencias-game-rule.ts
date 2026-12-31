import type { ExperienciasGameId } from "./experiencias-game-id";

/** Regra publicada pelo servidor para um jogo: meta, prêmio do dia e limites da partida. */
export type ExperienciasGameRule = {
  id: ExperienciasGameId;
  goal: number;
  rewardMf: number;
  minDurationMs: number;
  maxScore: number;
};
