import type { ExperienciasGameId } from "../experiencias-game-id";

export type JogoMeta = {
  id: ExperienciasGameId;
  titulo: string;
  chamada: string;
  objetivo: string;
  emoji: string;
  categoria: string;
  brilho: string;
};
