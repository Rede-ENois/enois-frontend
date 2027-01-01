import { describe, expect, it } from "vitest";

import { EXPERIENCIAS_GAME_IDS, isExperienciasGameId } from "./jogos";

describe("catálogo de jogos de /experiencias", () => {
  it("inclui os 14 jogos, inclusive Traço, e reconhece todos os ids", () => {
    expect(EXPERIENCIAS_GAME_IDS).toContain("labirinto");
    expect(EXPERIENCIAS_GAME_IDS).toContain("circuito");
    expect(EXPERIENCIAS_GAME_IDS).toContain("cesta");
    expect(EXPERIENCIAS_GAME_IDS).toContain("pula");
    expect(EXPERIENCIAS_GAME_IDS).toContain("balanca");
    expect(EXPERIENCIAS_GAME_IDS).toContain("traco");
    expect(EXPERIENCIAS_GAME_IDS).toHaveLength(14);
    for (const id of EXPERIENCIAS_GAME_IDS) {
      expect(isExperienciasGameId(id)).toBe(true);
    }
    expect(isExperienciasGameId("labirinto")).toBe(true);
    expect(isExperienciasGameId("circuito")).toBe(true);
    expect(isExperienciasGameId("cesta")).toBe(true);
    expect(isExperienciasGameId("pula")).toBe(true);
    expect(isExperienciasGameId("balanca")).toBe(true);
    expect(isExperienciasGameId("traco")).toBe(true);
    expect(isExperienciasGameId("nao_existe")).toBe(false);
  });
});
