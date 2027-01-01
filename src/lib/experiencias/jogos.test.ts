import { describe, expect, it } from "vitest";

import { EXPERIENCIAS_GAME_IDS, isExperienciasGameId } from "./jogos";

describe("catálogo de jogos de /experiencias", () => {
  it("inclui Labirinto e Circuito e reconhece todos os dez ids", () => {
    expect(EXPERIENCIAS_GAME_IDS).toContain("labirinto");
    expect(EXPERIENCIAS_GAME_IDS).toContain("circuito");
    expect(EXPERIENCIAS_GAME_IDS).toHaveLength(10);
    for (const id of EXPERIENCIAS_GAME_IDS) {
      expect(isExperienciasGameId(id)).toBe(true);
    }
    expect(isExperienciasGameId("labirinto")).toBe(true);
    expect(isExperienciasGameId("circuito")).toBe(true);
    expect(isExperienciasGameId("nao_existe")).toBe(false);
  });
});
