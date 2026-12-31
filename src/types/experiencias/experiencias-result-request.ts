import type { ExperienciasGameId } from "./experiencias-game-id";

export type ExperienciasResultRequest = {
  game: ExperienciasGameId;
  score: number;
  durationMs: number;
  mistakes?: number;
  runId?: string;
};
