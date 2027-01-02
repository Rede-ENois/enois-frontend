import type { ExperienciasGameId } from "@/types/experiencias/experiencias-game-id";

/** Partida registrada no aparelho para o histórico recente do hub. */
export type ExperienciasHistoryEntry = {
  id: string;
  game: ExperienciasGameId;
  score: number;
  playedAt: number;
};
