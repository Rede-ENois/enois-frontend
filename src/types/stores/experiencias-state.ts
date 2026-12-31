import type { ExperienciasGameId } from "@/types/experiencias/experiencias-game-id";

export type ExperienciasState = {
  best: Partial<Record<ExperienciasGameId, number>>;
  soundEnabled: boolean;
  recordScore: (game: ExperienciasGameId, score: number) => void;
  setSoundEnabled: (enabled: boolean) => void;
};
