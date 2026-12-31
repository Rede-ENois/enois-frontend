import type { ExperienciasGameId } from "@/types/components/experiencias-game-id";

export type ExperienciasState = {
  best: Partial<Record<ExperienciasGameId, number>>;
  recordScore: (game: ExperienciasGameId, score: number) => void;
};
