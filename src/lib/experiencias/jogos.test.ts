import { describe, expect, it } from "vitest";

import { EXPERIENCIAS_GAME_IDS, isExperienciasGameId } from "./jogos";

describe("catálogo de jogos de /experiencias", () => {
  it("inclui o Labirinto e reconhece todos os nove ids", () => {
    expect(EXPERIENCIAS_GAME_IDS).toContain("labirinto");
    expect(EXPERIENCIAS_GAME_IDS).toHaveLength(9);
    for (const id of EXPERIENCIAS_GAME_IDS) {
      expect(isExperienciasGameId(id)).toBe(true);
    }
    expect(isExperienciasGameId("labirinto")).toBe(true);
    expect(isExperienciasGameId("nao_existe")).toBe(false);
  });
});
