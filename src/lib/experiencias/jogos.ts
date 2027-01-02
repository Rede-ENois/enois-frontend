import type { ExperienciasGameId } from "@/types/experiencias/experiencias-game-id";

export const EXPERIENCIAS_GAME_IDS: readonly ExperienciasGameId[] = [
  "na_mosca",
  "eco",
  "empilha",
  "ritmo",
  "anzol",
  "desvia",
  "pares",
  "gatos",
  "labirinto",
  "circuito",
  "cesta",
  "pula",
  "balanca",
  "traco",
  "quebra_cabeca",
  "taverna",
  "mina",
  "cronicas",
  "fortaleza",
];

export function isExperienciasGameId(value: string): value is ExperienciasGameId {
  return (
    value === "na_mosca" ||
    value === "eco" ||
    value === "empilha" ||
    value === "ritmo" ||
    value === "anzol" ||
    value === "desvia" ||
    value === "pares" ||
    value === "gatos" ||
    value === "labirinto" ||
    value === "circuito" ||
    value === "cesta" ||
    value === "pula" ||
    value === "balanca" ||
    value === "traco" ||
    value === "quebra_cabeca" ||
    value === "taverna" ||
    value === "mina" ||
    value === "cronicas" ||
    value === "fortaleza"
  );
}
