import type { ExperienciasGameId } from "@/types/experiencias/experiencias-game-id";

export type ExperienciasState = {
  best: Partial<Record<ExperienciasGameId, number>>;
  favorites: ExperienciasGameId[];
  soundEnabled: boolean;
  recordScore: (game: ExperienciasGameId, score: number) => void;
  toggleFavorite: (game: ExperienciasGameId) => void;
  setSoundEnabled: (enabled: boolean) => void;
};
