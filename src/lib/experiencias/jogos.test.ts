import { describe, expect, it } from "vitest";

import { EXPERIENCIAS_GAME_IDS, isExperienciasGameId } from "./jogos";

describe("catálogo de jogos de /experiencias", () => {
  it("inclui Labirinto, Circuito, Cesta e Pula e reconhece todos os doze ids", () => {
    expect(EXPERIENCIAS_GAME_IDS).toContain("labirinto");
    expect(EXPERIENCIAS_GAME_IDS).toContain("circuito");
    expect(EXPERIENCIAS_GAME_IDS).toContain("cesta");
    expect(EXPERIENCIAS_GAME_IDS).toContain("pula");
    expect(EXPERIENCIAS_GAME_IDS).toHaveLength(12);
    for (const id of EXPERIENCIAS_GAME_IDS) {
      expect(isExperienciasGameId(id)).toBe(true);
    }
    expect(isExperienciasGameId("labirinto")).toBe(true);
    expect(isExperienciasGameId("circuito")).toBe(true);
    expect(isExperienciasGameId("cesta")).toBe(true);
    expect(isExperienciasGameId("pula")).toBe(true);
    expect(isExperienciasGameId("nao_existe")).toBe(false);
  });
});
