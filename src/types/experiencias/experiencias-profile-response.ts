import type { ExperienciasProfileGame } from "./experiencias-profile-game";

/** Sequência diária e progresso por jogo publicados por `GET /experiencias/perfil`. */
export type ExperienciasProfileResponse = {
  streakDays: number;
  longestStreak: number;
  playedToday: boolean;
  games: ExperienciasProfileGame[];
};
