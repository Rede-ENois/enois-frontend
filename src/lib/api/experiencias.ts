import type { ExperienceRanking } from "@/types/application/experiencias/experience-ranking";
import type { ExperienciaPrizeTable } from "@/types/application/experiencias/experiencia-prize-table";
import type { ExperienciaSubmitResult } from "@/types/application/experiencias/experiencia-submit-result";
import type { ExperienciasGameId } from "@/types/components/experiencias-game-id";

import { api } from "../api-client";

export const experienciasApi = {
  submitScore: (game: ExperienciasGameId, score: number) =>
    api.post<ExperienciaSubmitResult>("/experiences/scores", { game, score }),

  leaderboard: (game: ExperienciasGameId) =>
    api.get<ExperienceRanking>(`/experiences/leaderboard?game=${encodeURIComponent(game)}`),

  rewards: () => api.get<ExperienciaPrizeTable>("/experiences/rewards"),
};
