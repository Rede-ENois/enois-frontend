import type { ExperienciasAchievement } from "./experiencias-achievement";

/** Resposta de GET /experiencias/conquistas: catálogo com o estado de cada conquista. */
export type ExperienciasAchievementsResponse = {
  unlocked: number;
  total: number;
  items: ExperienciasAchievement[];
};
