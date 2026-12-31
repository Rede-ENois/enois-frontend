import type { ExperienceRanking } from "@/types/application/experiencias/experience-ranking";
import type { ExperienciasGameId } from "@/types/components/experiencias-game-id";

import { api } from "../api-client";

export const experienciasApi = {
  submitScore: (game: ExperienciasGameId, score: number) =>
    api.post<{ game: string; bestScore: number }>("/experiences/scores", { game, score }),

  leaderboard: (game: ExperienciasGameId) =>
    api.get<ExperienceRanking>(`/experiences/leaderboard?game=${encodeURIComponent(game)}`),
};
