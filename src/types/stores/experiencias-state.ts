import type { ExperienciasGameId } from "@/types/experiencias/experiencias-game-id";
import type { ExperienciasHistoryEntry } from "@/types/stores/experiencias-history-entry";

export type ExperienciasState = {
  best: Partial<Record<ExperienciasGameId, number>>;
  favorites: ExperienciasGameId[];
  history: ExperienciasHistoryEntry[];
  soundEnabled: boolean;
  recordScore: (game: ExperienciasGameId, score: number) => void;
  recordPlay: (game: ExperienciasGameId, score: number, playedAt?: number) => void;
  toggleFavorite: (game: ExperienciasGameId) => void;
  setSoundEnabled: (enabled: boolean) => void;
};
