import { describe, expect, it } from "vitest";

import { EXPERIENCIAS_GAME_IDS, isExperienciasGameId } from "./jogos";

describe("catálogo de jogos de /experiencias", () => {
  it("inclui os 15 jogos, inclusive Quebra-cabeça, e reconhece todos os ids", () => {
    expect(EXPERIENCIAS_GAME_IDS).toContain("labirinto");
    expect(EXPERIENCIAS_GAME_IDS).toContain("circuito");
    expect(EXPERIENCIAS_GAME_IDS).toContain("cesta");
    expect(EXPERIENCIAS_GAME_IDS).toContain("pula");
    expect(EXPERIENCIAS_GAME_IDS).toContain("balanca");
    expect(EXPERIENCIAS_GAME_IDS).toContain("traco");
    expect(EXPERIENCIAS_GAME_IDS).toContain("quebra_cabeca");
    expect(EXPERIENCIAS_GAME_IDS).toContain("taverna");
    expect(EXPERIENCIAS_GAME_IDS).toContain("mina");
    expect(EXPERIENCIAS_GAME_IDS).toContain("cronicas");
    expect(EXPERIENCIAS_GAME_IDS).toContain("fortaleza");
    expect(EXPERIENCIAS_GAME_IDS).toHaveLength(19);
    for (const id of EXPERIENCIAS_GAME_IDS) {
      expect(isExperienciasGameId(id)).toBe(true);
    }
    expect(isExperienciasGameId("labirinto")).toBe(true);
    expect(isExperienciasGameId("circuito")).toBe(true);
    expect(isExperienciasGameId("cesta")).toBe(true);
    expect(isExperienciasGameId("pula")).toBe(true);
    expect(isExperienciasGameId("balanca")).toBe(true);
    expect(isExperienciasGameId("traco")).toBe(true);
    expect(isExperienciasGameId("quebra_cabeca")).toBe(true);
    expect(isExperienciasGameId("taverna")).toBe(true);
    expect(isExperienciasGameId("mina")).toBe(true);
    expect(isExperienciasGameId("cronicas")).toBe(true);
    expect(isExperienciasGameId("fortaleza")).toBe(true);
    expect(isExperienciasGameId("nao_existe")).toBe(false);
  });
});
